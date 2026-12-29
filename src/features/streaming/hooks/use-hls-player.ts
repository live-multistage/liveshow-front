'use client';

import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import Hls from 'hls.js';
import { config } from '@/config';
import { tokenStore } from '@/lib/auth/token-store';
import {
  extractPt,
  replacePtParam,
  resolveMediaUrl as resolveSharedMediaUrl,
  stripPt,
} from '@live-show/api-contracts';
import type { LiveCamera } from '../types/live.types';
import { absoluteToLocal } from '../utils/replay-timeline';
import type { ReplaySegmentCoverage } from '../utils/replay-timeline';
import type { ClockSample } from './use-clock-sync';
import { audioTrackIndexForCamera } from '../components/audio-track';
import { reachableLivePosition, watchStuckStart } from './hls-start-watchdog';
import { longGopLiveSync } from './long-gop-latency';
import { levelIndexForHeight, levelIndexForTile } from './quality-height';
import { AUTO_LEVEL } from './use-quality-levels';

export interface QualityLevel {
  index: number;
  height: number;
}

// Re-exported: existing callers import these from this module.
export { extractPt, replacePtParam, stripPt };

export function resolveMediaUrl(path: string): string {
  return resolveSharedMediaUrl(config.apiUrl, path);
}

// Bunny Token Authentication params on a CDN-signed manifest URL that its
// children (parts/segments/child playlists) must inherit — hls.js does not
// propagate query strings to the requests it derives from a playlist, and
// Bunny scopes the signature to `token_path`'s directory rather than to each
// file individually.
const CDN_SIGNING_PARAMS = ['token', 'expires', 'token_path'] as const;

function cdnSigningParams(manifestUrl: string): [string, string][] {
  const q = manifestUrl.indexOf('?');
  if (q === -1) return [];
  const params = new URLSearchParams(manifestUrl.slice(q + 1));
  return CDN_SIGNING_PARAMS.filter((k) => params.has(k)).map((k) => [k, params.get(k)!]);
}

// True when the child request path falls under the Bunny `token_path`
// directory — decoded on both sides so the comparison is exact.
function childUnderTokenPath(url: string, tokenPath: string): boolean {
  try {
    return new URL(url, 'https://x').pathname.startsWith(tokenPath);
  } catch {
    return false;
  }
}

// Append any CDN signing params missing from a child request URL. No-op when
// there is nothing to propagate (non-CDN) or the URL already carries them.
function withCdnSigningParams(url: string, params: [string, string][]): string {
  if (params.length === 0) return url;
  // Bunny scopes the signature to `token_path`'s directory. Copying it onto a
  // child OUTSIDE that directory — an /api/origin/* rendition referenced by an
  // /api/packages/* signed master — makes the edge 403: the request path isn't
  // under token_path. Only children that actually fall under it inherit the
  // signature; /api/origin/* is never Bunny-signed (no token_path applies to
  // it) but is NOT public — the backend's LiveMediaGuard still gates it on
  // either the CDN edge's X-Origin-Key or a live `pt`, so it must go through
  // untouched here rather than get a Bunny signature it was never issued.
  const tokenPath = params.find(([k]) => k === 'token_path')?.[1];
  if (tokenPath && !childUnderTokenPath(url, tokenPath)) return url;
  const q = url.indexOf('?');
  const search = new URLSearchParams(q === -1 ? '' : url.slice(q + 1));
  let changed = false;
  for (const [k, v] of params) {
    if (!search.has(k)) {
      search.set(k, v);
      changed = true;
    }
  }
  if (!changed) return url;
  return `${q === -1 ? url : url.slice(0, q)}?${search.toString()}`;
}

// How far behind the live edge hls.js tolerates before it force-seeks the
// element back to liveSyncPosition on the next playlist refresh (see
// stream-controller's synchronizeToLiveEdge). Expressed in target durations.
// While the viewer is scrubbed back in the DVR window this MUST be lifted, or
// hls.js yanks them forward again within ~16s of playback.
export function maxLatencyDurationCount(hasLl: boolean, dvrActive: boolean): number {
  if (dvrActive) return Infinity;
  return hasLl ? 5 : 8;
}

// Replay agora chega de dois jeitos: `Bearer` (web, token de 900s renovado pelo
// httpClient) ou `?pt` na própria URL (token de 1h, o único caminho possível
// para um player nativo). Quando o manifest veio com `pt`, o header não só é
// desnecessário como seria a prova ERRADA a rotacionar: o `pt` é que expira
// junto da sessão, e é ele que os filhos do manifest carregam.
export function replayXhrSetup(opts: {
  manifestUrl: string;
  latestPt: string | null;
  bearer: string | null;
}): (xhr: XMLHttpRequest, url: string) => void {
  const manifestPt = extractPt(opts.manifestUrl);
  return (xhr, url) => {
    if (manifestPt) {
      const next = replacePtParam(url, opts.latestPt ?? manifestPt);
      if (next !== url) {
        xhr.open('GET', next, true);
        return;
      }
      // Child URL had no `pt`/`token` param for replacePtParam to rewrite
      // (e.g. a relative segment URL hls.js resolved without one) — fall back
      // to the bearer so the request isn't sent with no credential at all.
    }
    if (opts.bearer) xhr.setRequestHeader('Authorization', `Bearer ${opts.bearer}`);
  };
}

// Media time at which a live panel shows the wall-clock instant `epochMs`, from
// the PROGRAM-DATE-TIME of its playlist (null when it carries none).
function mediaTimeAt(fragments: { start: number; programDateTime: number | null }[], epochMs: number): number | null {
  const dated = fragments.filter((f) => f.programDateTime !== null);
  if (dated.length === 0) return null;
  const frag = dated.findLast((f) => f.programDateTime! <= epochMs) ?? dated[0];
  return Math.max(dated[0].start, frag.start + (epochMs - frag.programDateTime!) / 1000);
}

// Best-effort unmuted autoplay (YouTube-style): try to play with sound; if the
// browser blocks autoplay-with-sound, fall back to muted (always allowed) and
// notify the parent so its mute UI matches reality. Only attempts unmuted when
// the element started unmuted, so muted tiles are unaffected.
export function playBestEffort(video: HTMLVideoElement, onBlocked?: () => void) {
  video.play().catch(() => {
    if (!video.muted) {
      video.muted = true;
      onBlocked?.();
      void video.play().catch(() => {});
    }
  });
}

const MAX_AUTH_RECOVERIES = 3;
const SLOW_RETRY_MS = 15_000;

export interface UseHlsPlayerOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  camera: LiveCamera;
  mode: 'live' | 'replay';
  isFocused: boolean;
  // Live only: the viewer has scrubbed back into the DVR window. Relaxes
  // hls.js's forced catch-up to the live edge and suspends the focus snap, so
  // a rewound position actually holds (and survives a camera switch).
  dvrActive?: boolean;
  // Replay's shared paused state — read at MANIFEST_PARSED time to decide
  // whether a freshly-parsed panel may autoplay.
  paused?: boolean;
  // Target height in px (-1 = auto), resolved per panel against its own ladder.
  selectedHeight?: number;
  // On-screen height of a secondary panel (PiP, rail, grid, drawer preview): it
  // loads only the rendition that covers it. Undefined = the main view.
  tileHeight?: number;
  // Not on screen: the panel stays mounted but downloads nothing, and rejoins
  // the others when it comes back.
  suspended?: boolean;
  // The primary panel's clock (see use-clock-sync), and in replay the event's
  // absolute instant with this camera's coverage: where a panel rejoins.
  clockRef?: RefObject<ClockSample | null>;
  positionMs?: number;
  coverage?: ReplaySegmentCoverage[];
  selectedAudioCameraId?: string;
  // Source track of the selected audio camera (language). 0 = program audio.
  selectedAudioTrackIndex?: number;
  onLevelsReady?: (levels: QualityLevel[]) => void;
  onAutoplayBlocked?: () => void;
  // Side-effect callbacks — the hook owns playback lifecycle only; analytics
  // and toasts stay with the caller.
  onLlFallback?: (reason: 'stalls' | 'fatal', detail?: string) => void;
  onFatalError?: () => void;
}

export interface UseHlsPlayerResult {
  // manifestPath is null while the camera is broadcasting but not yet
  // transcoding (WAITING_VIEWERS/QUEUED/STARTING on the backend) — this
  // viewer joining is what triggers the backend to start it. The parent's
  // live-playback query keeps polling every 5s, so this becomes non-null on
  // its own once the backend promotes the job to RUNNING.
  connecting: boolean;
  error: boolean;
  // Live hls instance (null on the Safari-native path). Exposed for
  // cross-panel coordination that needs playingDate/liveSyncPosition —
  // e.g. the wall-clock camera sync (use-clock-sync).
  hlsRef: RefObject<Hls | null>;
}

// The entire hls.js lifecycle for one camera panel: instance creation and
// tuning (STANDARD vs LL-HLS), Safari's native-HLS branch, manifest/levels,
// alternate audio selection, the LL→STANDARD fallback latch, quality pinning
// and the focus live-edge snap. Extracted from VideoPanel (see
// docs/review/video-panel-review.md) — behavior is characterized by
// VideoPanel.characterization.test.tsx.
export function useHlsPlayer({
  videoRef,
  camera,
  mode,
  isFocused,
  dvrActive = false,
  paused,
  selectedHeight,
  tileHeight,
  suspended = false,
  clockRef,
  positionMs,
  coverage,
  selectedAudioCameraId,
  selectedAudioTrackIndex = 0,
  onLevelsReady,
  onAutoplayBlocked,
  onLlFallback,
  onFatalError,
}: UseHlsPlayerOptions): UseHlsPlayerResult {
  const hlsRef = useRef<Hls | null>(null);
  // MANIFEST_PARSED's handler is created once per `src` (see the hls effect's
  // own deps below) and fires asynchronously — its closure would otherwise
  // see the `paused` value from whenever that effect last ran, not whatever
  // it is by the time the manifest actually finishes parsing.
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  // Refs so MANIFEST_PARSED (fires async, once per src) applies the current
  // quality choice rather than whatever it was when the load effect ran.
  const tileHeightRef = useRef(tileHeight);
  tileHeightRef.current = tileHeight;
  const suspendedRef = useRef(suspended);
  // Sampled during render: a panel promoted straight to primary takes the clock
  // over in this same commit, and the old primary's cleanup erases it.
  const rejoinRef = useRef<{ clock: ClockSample | null; positionMs?: number; coverage?: ReplaySegmentCoverage[] }>({ clock: null });
  if (suspendedRef.current && !suspended) {
    rejoinRef.current = { clock: clockRef?.current ?? null, positionMs, coverage };
  }
  suspendedRef.current = suspended;
  // From leaving the background until the playlist is fresh again: positions
  // computed from the old one are wrong.
  const rejoiningRef = useRef(false);
  const selectedHeightRef = useRef(selectedHeight);
  selectedHeightRef.current = selectedHeight;
  // llPath carries a fresh ?token= on every 5s playback poll — a new string
  // each time. The build effect must NOT depend on it (that would rebuild
  // the player every poll); it depends on the stable hasLl boolean below.
  // Token freshness instead rides per-request: the LL xhrSetup below reads
  // this ref on every outgoing hls.js request and rewrites the token to
  // whatever the latest poll produced — the same trick ptRef uses for the
  // STANDARD path — so a session outliving one token's TTL never 403s.
  const llPathRef = useRef(camera.llPath);
  llPathRef.current = camera.llPath;
  // Read by the AUDIO_TRACKS_UPDATED handler below — tracks arrive after the
  // manifest parses, long after the mount-time selection effect already ran
  // against an empty track list.
  const selectedAudioCameraIdRef = useRef(selectedAudioCameraId);
  selectedAudioCameraIdRef.current = selectedAudioCameraId;
  const selectedAudioTrackIndexRef = useRef(selectedAudioTrackIndex);
  selectedAudioTrackIndexRef.current = selectedAudioTrackIndex;
  // Callback refs: the callers pass inline lambdas; routing them through refs
  // keeps the build effect's dep list stable ([srcBase, hasLl]).
  const onLevelsReadyRef = useRef(onLevelsReady);
  onLevelsReadyRef.current = onLevelsReady;
  const onAutoplayBlockedRef = useRef(onAutoplayBlocked);
  onAutoplayBlockedRef.current = onAutoplayBlocked;
  const onLlFallbackRef = useRef(onLlFallback);
  onLlFallbackRef.current = onLlFallback;
  const onFatalErrorRef = useRef(onFatalError);
  onFatalErrorRef.current = onFatalError;

  const applyLevel = (hls: Hls) => {
    if (!hls.levels || hls.levels.length === 0) return;
    const selected = selectedHeightRef.current ?? AUTO_LEVEL;
    const tile = tileHeightRef.current;
    let level = AUTO_LEVEL;
    if (tile !== undefined) level = levelIndexForTile(hls.levels, tile, selected === AUTO_LEVEL ? null : selected);
    else if (selected !== AUTO_LEVEL) level = levelIndexForHeight(hls.levels, selected);

    if (level === (hls.autoLevelEnabled ? AUTO_LEVEL : hls.loadLevel)) return;
    const loading = hls.levels[hls.loadLevel];
    // Never `currentLevel`: it empties the buffer and freezes the picture. Going
    // down keeps what was already downloaded; going up replaces it from the next
    // segment on.
    if (level !== AUTO_LEVEL && loading && hls.levels[level].height < loading.height) hls.loadLevel = level;
    else hls.nextLevel = level;
  };

  const [error, setError] = useState(false);
  // While hls.js is retrying a fatal network error (stream still booting, or a
  // transient blip) the panel stays in "connecting" instead of showing signal
  // lost — see the ERROR handler in the build effect.
  const [retrying, setRetrying] = useState(false);
  const connecting = camera.manifestPath === null || retrying;
  const src = camera.manifestPath === null ? null : resolveMediaUrl(camera.manifestPath);
  // The live src carries a rotating token every 5s poll — a `?pt` for the
  // origin/LL path, or the Bunny `?token/expires/token_path` for the CDN path.
  // Keying the build effect on the token-STRIPPED src rebuilds only on a REAL
  // source change (packageId / job rotation), NOT on a token rotation — same
  // trick as llPathRef for the LL path. Critically this now covers the CDN
  // signature too (stripPt drops it): otherwise `expires` in the key rebuilt
  // the whole hls instance every ~150s bucket, which stalls the live resync
  // (the freeze). The build reads the latest full src through srcRef, and
  // every hls.js request re-signs its children from that fresh src via the
  // effect's xhrSetup (CDN) / ptRef (origin/LL).
  const srcBase = src === null ? null : stripPt(src);
  const srcRef = useRef(src);
  srcRef.current = src;
  const ptRef = useRef<string | null>(null);
  ptRef.current = camera.manifestPath ? extractPt(camera.manifestPath) : null;
  // Latches once the LL-HLS path proves unreliable (repeated stalls or a
  // fatal hls.js error) for this camera's src — forces the STANDARD ABR
  // origin for the rest of this mount instead of flapping back to LL-HLS.
  const [forceStandard, setForceStandard] = useState(false);
  // Keyed on camera identity, not `src` — src's packageId can rotate mid-show
  // for the same STANDARD camera (job restart), which must NOT re-arm LL.
  // Only a genuine camera switch (this panel now shows a different camera)
  // should reset the latch.
  useEffect(() => {
    setForceStandard(false);
  }, [camera.cameraId]);
  // Stable selector for the build effect below — camera.llPath itself changes
  // on every 5s poll (fresh token), so it can't be a dep without rebuilding
  // the player every poll (see llPathRef above).
  const hasLl = mode === 'live' && !!camera.llPath && !forceStandard;
  // A refused token is final for that token, not for the panel: the next poll
  // brings another, but the build effect is keyed on the token-less srcBase.
  // Compares the whole src so a rotated Bunny signature counts too.
  // Minimum catch-up window for this hls instance, in target durations. Raised
  // for a long GOP: hls.js would otherwise seek it forward to where it can't play.
  const catchUpFloorRef = useRef(0);
  const dvrActiveRef = useRef(dvrActive);
  dvrActiveRef.current = dvrActive;
  // Held by the start watchdog: its media only plays far behind the edge.
  const heldRef = useRef(false);
  const applyCatchUp = (hls: Hls) => {
    hls.config.liveMaxLatencyDurationCount = Math.max(
      maxLatencyDurationCount(hasLl, dvrActiveRef.current || heldRef.current),
      catchUpFloorRef.current,
    );
  };
  const [authFailedSrc, setAuthFailedSrc] = useState<string | null>(null);
  // Bumped to build a fresh hls instance on the same src.
  const [rebuilds, setRebuilds] = useState(0);
  const authRecoveriesRef = useRef(0);
  // Where a rebuilt instance should start: the viewer's DVR position, which a
  // rebuild would otherwise reset to the live edge.
  const resumeAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (authFailedSrc === null || src === null || src === authFailedSrc) return;
    setAuthFailedSrc(null);
    setRebuilds((n) => n + 1);
  }, [src, authFailedSrc]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;
    setError(false);
    setRetrying(false);

    if (!Hls.isSupported()) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = srcRef.current!;
        const onErr = () => setError(true);
        video.addEventListener('error', onErr);
        // Live only: jump to the live edge once metadata loads. Replay is a
        // closed VOD timeline — starting at 0 (the browser default) is correct.
        if (mode === 'live') {
          const seekLive = () => {
            const s = video.seekable;
            if (s.length) video.currentTime = s.end(s.length - 1);
            // Safari won't autoplay unmuted via the attribute — kick it here.
            if (!suspendedRef.current) playBestEffort(video, onAutoplayBlockedRef.current);
          };
          video.addEventListener('loadedmetadata', seekLive);
          // ponytail: Safari native HLS has no request hook — it can't rewrite
          // `pt` per request like hls.js's xhrSetup above, so the token baked
          // into video.src at load still expires at 300s (R6) here. Re-point
          // src to the freshest token (srcRef, updated every 5s poll) at a
          // cadence safely under that TTL; the reassignment triggers Safari's
          // native reload, and the loadedmetadata listener above re-seeks to
          // the live edge and resumes playback — reusing the same recovery
          // path as the initial load. The reload also yanks a DVR-scrubbed
          // viewer back to the live edge, so the interval stays as long as
          // the TTL safely allows rather than tightening it further.
          let lastNativeSrc = srcRef.current;
          const REFRESH_MS = 240_000;
          const refresh = setInterval(() => {
            if (srcRef.current && srcRef.current !== lastNativeSrc) {
              lastNativeSrc = srcRef.current;
              video.src = srcRef.current;
            }
          }, REFRESH_MS);
          return () => {
            clearInterval(refresh);
            video.removeEventListener('loadedmetadata', seekLive);
            video.removeEventListener('error', onErr);
          };
        }
        return () => video.removeEventListener('error', onErr);
      }
      setError(true);
      return;
    }

    // LOW events: start on the LL-HLS path (real part-based playlists from
    // MediaMTX); fall back to the STANDARD transcoded ABR origin after
    // repeated stalls or a fatal error on that path — LL-HLS has no ABR
    // ladder, so bad bandwidth must degrade to it rather than freeze.
    // STANDARD events (llPath null) and replay always use the STANDARD
    // tuning below, unchanged from before this fallback existed.
    const activeSrc = hasLl ? resolveMediaUrl(llPathRef.current!) : srcRef.current!;
    const resumeAt = resumeAtRef.current;
    resumeAtRef.current = null;

    // ~3 segments (~6s) behind the live edge on the STANDARD tuning.
    // lowLatencyMode/tighter sync only makes sense against the LL-HLS
    // part-based playlist (activeSrc above) — our ffmpeg STANDARD origin
    // does not emit parts, so enabling it there only inherits aggressive
    // buffer tuning that stalls on any hiccup (TS transmux, late segment,
    // GC pause). No-ops for replay (VOD playlists ignore live sync tuning).
    const hls = new Hls({
      // A hidden panel reads the master playlist and stops there.
      autoStartLoad: !suspendedRef.current,
      lowLatencyMode: hasLl,
      liveSyncDurationCount: hasLl ? 2 : 3,
      // Built at the non-DVR value; the effect below re-applies the relaxed one
      // in the same commit when the viewer is currently scrubbed back.
      liveMaxLatencyDurationCount: maxLatencyDurationCount(hasLl, false),
      backBufferLength: 10,
      maxLiveSyncPlaybackRate: 1.5,
      ...(resumeAt !== null && { startPosition: resumeAt }),
      // Replay routes (manifest + segments) are JWT-gated, unlike live's
      // public /origin/* origin serving — attach the bearer token to every
      // request hls.js makes. No-op for live (mode default), so live's
      // network behavior is unchanged.
      ...(mode === 'replay' && {
        xhrSetup: (xhr: XMLHttpRequest, url: string) =>
          replayXhrSetup({
            manifestUrl: srcRef.current ?? '',
            latestPt: ptRef.current,
            bearer: tokenStore.get(),
          })(xhr, url),
      }),
      // Live STANDARD, direct mode (no CDN): every request (master, rendition
      // manifest, segment, EXT-X-KEY) carries a `?pt` token baked in when its
      // manifest was loaded; that token expires at 300s (R6). Rewrite each
      // outgoing URL's `pt` to the freshest token (refreshed every 5s poll via
      // ptRef) so live playback never 401/403s at the token boundary. With
      // the CDN on, there's no `pt` at all — the Bunny directory token
      // (withCdnSigningParams below) carries auth instead, since a `pt` in
      // the URL would poison the CDN cache key and the Bunny token hash.
      // hls.js 1.6's xhr-loader runs xhrSetup BEFORE opening and only opens
      // itself when `!xhr.readyState`, so opening here with the rewritten URL
      // wins. The LL path has its own xhrSetup branch below (mode === 'live'
      // && hasLl) that rotates the MediaMTX `?token` from llPathRef the same
      // way this one rotates `pt` — not left untouched.
      ...(mode === 'live' &&
        !hasLl && {
          xhrSetup: (xhr: XMLHttpRequest, url: string) => {
            // hls.js resolves child requests (parts/segments/child playlists)
            // against the manifest URL but does not carry its query string —
            // a CDN manifest's Bunny signature (token/expires/token_path) must
            // be copied onto them explicitly or they 403 at the edge.
            const withCdn = withCdnSigningParams(url, cdnSigningParams(srcRef.current ?? ''));
            const next = replacePtParam(withCdn, ptRef.current);
            if (next !== url) xhr.open('GET', next, true);
          },
        }),
      // LL-HLS (LOW events): the MediaMTX-signed `?token` currently lives 1h
      // (R6 will shorten it once the backend rotates it faster), but the
      // player session can outlive even a short TTL — rewrite every
      // outgoing request's token to whatever the latest 5s poll produced via
      // llPathRef, the same per-request rotation the STANDARD branch above
      // does with ptRef. Without this the fallback latch was doing double
      // duty as an expiry handler: a token-expiry 403 looked identical to a
      // dead LL origin and silently demoted the viewer to STANDARD.
      ...(mode === 'live' &&
        hasLl && {
          xhrSetup: (xhr: XMLHttpRequest, url: string) => {
            const next = replacePtParam(url, extractPt(llPathRef.current ?? ''));
            if (next !== url) xhr.open('GET', next, true);
          },
        }),
    });
    // A new instance starts unheld and with no long-GOP floor, but must come up
    // with the current DVR catch-up, which the effect below only re-applies
    // when dvrActive changes.
    catchUpFloorRef.current = 0;
    heldRef.current = false;
    applyCatchUp(hls);
    hls.loadSource(activeSrc);
    hls.attachMedia(video);
    // A fatal *network* error on the STANDARD path is usually the stream still
    // booting (the first viewer hits the manifest before the origin serves it)
    // or a transient blip — retry with backoff and keep the panel in
    // "connecting" instead of declaring signal lost and forcing a reload. Auth
    // failures (401/403) are deterministic and escalate immediately.
    let networkRetries = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const MAX_NETWORK_RETRIES = 10;
    // Set once the fast retries ran out on a live panel (see below), so the
    // loss is reported once however long the origin stays down.
    let signalLost = false;
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      const sorted = hls.levels
        .map((l, i) => ({ index: i, height: l.height }))
        .sort((a, b) => b.height - a.height);
      onLevelsReadyRef.current?.(sorted);
      applyLevel(hls);
      // Live always autoplays; replay only if not currently paused (a fresh
      // camera thumbnail/tile shouldn't start itself just because its own
      // manifest happened to finish parsing after the shared paused state
      // was already set).
      if (!suspendedRef.current && (mode !== 'replay' || !pausedRef.current)) {
        playBestEffort(video, onAutoplayBlockedRef.current);
      }
      // A parsed manifest means the stream is up — reset the retry budget so a
      // later drop gets its own fresh window, and clear the waiting state.
      networkRetries = 0;
      setRetrying(false);
    });
    // Apply the selected audio camera once the alternate tracks actually
    // exist — the selection effect below runs against an empty track list at
    // mount, so without this the initial choice was never applied and the
    // manifest's DEFAULT track played instead.
    hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
      const idx = audioTrackIndexForCamera(
        hls.audioTracks.map((t) => ({ id: t.id, name: t.name })),
        selectedAudioCameraIdRef.current,
        selectedAudioTrackIndexRef.current,
      );
      if (idx >= 0 && hls.audioTrack !== idx) hls.audioTrack = idx;
    });
    // Stalls within the last 30s on the LL path — 3 of them means the LL
    // origin can't keep this connection fed; drop the ABR-less LL path for
    // the STANDARD ladder instead of leaving the viewer frozen. The switch
    // is silent for the viewer (no visual signal by design) but reported via
    // onLlFallback, so ops can see how often LOW degrades and why.
    let stalls: number[] = [];
    let trackedFallback = false;
    const fallBackToStandard = (reason: 'stalls' | 'fatal', detail?: string) => {
      if (!trackedFallback) {
        trackedFallback = true;
        onLlFallbackRef.current?.(reason, detail);
      }
      setForceStandard(true); // re-runs this effect on the STANDARD src
    };
    hls.on(Hls.Events.ERROR, (_evt, data) => {
      if (hasLl && data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR) {
        const now = Date.now();
        stalls = [...stalls.filter((t) => now - t < 30_000), now];
        if (stalls.length >= 3) fallBackToStandard('stalls');
      }
      if (data.fatal) {
        if (hasLl) {
          fallBackToStandard('fatal', data.details); // LL path dead (MediaMTX down, token expired)
          return;
        }
        const isAuth = data.response?.code === 401 || data.response?.code === 403;
        if (
          data.type === Hls.ErrorTypes.NETWORK_ERROR &&
          !isAuth &&
          networkRetries < MAX_NETWORK_RETRIES
        ) {
          // Stream booting or a blip — stay in "connecting" and retry, backing
          // off up to 5s, instead of forcing the viewer to reload.
          networkRetries += 1;
          setError(false);
          setRetrying(true);
          clearTimeout(retryTimer);
          retryTimer = setTimeout(() => {
            // startLoad has nothing to resume before a manifest ever loaded.
            if (hls.levels?.length) {
              if (!suspendedRef.current) hls.startLoad();
            } else hls.loadSource(srcRef.current!);
          }, Math.min(1000 * networkRetries, 5000));
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
          return;
        }
        // Past the fast retries (~45 s) a live origin is down, not booting: a
        // deploy or a restart. Say so, but keep trying slowly; giving up left
        // every viewer on "no signal" until they reloaded. A refused token
        // has its own bounded recovery below.
        if (mode === 'live' && data.type === Hls.ErrorTypes.NETWORK_ERROR && !isAuth) {
          setRetrying(false);
          setError(true);
          if (!signalLost) onFatalErrorRef.current?.();
          signalLost = true;
          clearTimeout(retryTimer);
          retryTimer = setTimeout(() => hls.loadSource(srcRef.current!), SLOW_RETRY_MS);
          return;
        }
        setRetrying(false);
        setError(true);
        onFatalErrorRef.current?.();
        // Bounded: tokens that keep being refused mean the entitlement is gone,
        // and each rebuild would repeat onFatalError every poll.
        if (mode === 'live' && isAuth && authRecoveriesRef.current < MAX_AUTH_RECOVERIES) {
          authRecoveriesRef.current += 1;
          resumeAtRef.current = dvrActiveRef.current ? video.currentTime : null;
          setAuthFailedSrc(srcRef.current);
        }
      }
    });
    // MANIFEST_PARSED doesn't fire again after a drop in mid-show. Real media is
    // the proof it's back; a playlist isn't, since its segments can still fail.
    hls.on(Hls.Events.FRAG_BUFFERED, () => {
      authRecoveriesRef.current = 0;
      networkRetries = 0;
      setRetrying(false);
      if (signalLost) setError(false);
      signalLost = false;
    });
    if (mode === 'live' && !hasLl) {
      hls.on(Hls.Events.LEVEL_LOADED, (_evt, { details }) => {
        if (!details.live) return;
        const durations = details.fragments.map((f) => f.duration);
        const sync = longGopLiveSync(durations, details.targetduration);
        if (sync === null || (hls.config.liveSyncDuration ?? 0) >= sync) return;
        hls.targetLatency = sync;
        catchUpFloorRef.current = Math.ceil((sync + Math.max(...durations)) / details.targetduration);
        applyCatchUp(hls);
        // hls.js already picked its start position for the old distance.
        const start = hls.liveSyncPosition;
        if (!hls.hasEnoughToStart && start !== null) hls.startLoad(start);
      });
    }
    hlsRef.current = hls;
    const stopStartWatchdog =
      mode === 'live'
        ? watchStuckStart(hls, video, {
            cameraId: camera.cameraId,
            onHeldChange: (held) => {
              heldRef.current = held;
              applyCatchUp(hls);
            },
            onEdgeRequested: () => setRebuilds((n) => n + 1),
          })
        : undefined;

    return () => {
      stopStartWatchdog?.();
      clearTimeout(retryTimer);
      hls.destroy();
      hlsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srcBase, hasLl, rebuilds]);

  // DVR: while the viewer sits behind the live edge, hls.js must stop dragging
  // them back to it. Applied to EVERY live panel, not just the primary — the
  // followers chase the primary's wall clock (use-clock-sync) and would
  // otherwise fight their own forced catch-up on each playlist refresh.
  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls || mode !== 'live') return;
    applyCatchUp(hls);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dvrActive, hasLl, mode, srcBase]);

  // Off screen → stop downloading. Back on screen → rejoin the other cameras at
  // the instant they show, not where this one stopped.
  const wasSuspendedRef = useRef(suspended);
  useEffect(() => {
    const wasSuspended = wasSuspendedRef.current;
    wasSuspendedRef.current = suspended;
    const hls = hlsRef.current;
    const video = videoRef.current;
    if (!video || suspended === wasSuspended) return;
    if (hls) hls.config.autoStartLoad = !suspended;
    if (suspended) {
      rejoiningRef.current = false;
      hls?.stopLoad();
      video.pause();
      return;
    }

    // Before loading resumes, or the first segment comes in the wrong size.
    if (hls) applyLevel(hls);
    let stopWaiting: (() => void) | undefined;
    const { clock, positionMs: at, coverage: stretches } = rejoinRef.current;
    if (mode === 'replay') {
      const local = stretches && at !== undefined ? absoluteToLocal(stretches, at) : null;
      if (local !== null) video.currentTime = local;
      if (hls?.levels?.length) hls.startLoad(local ?? -1);
    } else if (!hls) {
      const s = video.seekable;
      if (s.length && !dvrActiveRef.current) video.currentTime = s.end(s.length - 1);
    } else {
      rejoiningRef.current = true;
      const rejoin = (_evt: unknown, { details }: { details: { fragments: { start: number; programDateTime: number | null }[] } }) => {
        stopWaiting?.();
        const shared = clock && mediaTimeAt(details.fragments, clock.epochMs + performance.now() - clock.sampledAt);
        // Never loaded before: hls.js starts at the live edge by itself, which
        // is only wrong for a viewer who scrubbed back.
        if (!hls.hasEnoughToStart) {
          if (dvrActiveRef.current && shared !== null) hls.startLoad(shared);
          return;
        }
        const target = Math.min(shared ?? Infinity, reachableLivePosition(video, hls));
        if (Number.isFinite(target) && Math.abs(target - video.currentTime) > 1) video.currentTime = target;
      };
      hls.on(Hls.Events.LEVEL_UPDATED, rejoin);
      stopWaiting = () => {
        hls.off(Hls.Events.LEVEL_UPDATED, rejoin);
        rejoiningRef.current = false;
      };
      if (hls.levels?.length) hls.startLoad();
    }
    if (!pausedRef.current) playBestEffort(video, onAutoplayBlockedRef.current);
    return () => stopWaiting?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suspended]);

  // When this panel becomes the focused/main view (live), snap it to the live
  // edge. Secondary panels stay alive but can drift a second or two behind
  // live, so promoting one would otherwise reveal it slightly out of sync with
  // real time / the other tiles. Only nudges FORWARD, and only on a real gap.
  // Suspended during DVR playback: there, being behind live is the viewer's
  // explicit choice, and a camera switch must not silently cancel it.
  useEffect(() => {
    if (mode !== 'live' || !isFocused || dvrActive || rejoiningRef.current) return;
    const hls = hlsRef.current;
    const video = videoRef.current;
    if (!hls || !video) return;
    // Bounded by where the panel can still play: a held panel snapped to the
    // edge froze there.
    const target = reachableLivePosition(video, hls);
    if (Number.isFinite(target) && target - video.currentTime > 1) {
      video.currentTime = target;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused, mode, dvrActive]);

  useEffect(() => {
    if (hlsRef.current) applyLevel(hlsRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tileHeight, selectedHeight]);

  useEffect(() => {
    const hls = hlsRef.current;
    if (!hls) return;
    const idx = audioTrackIndexForCamera(
      hls.audioTracks.map((t) => ({ id: t.id, name: t.name })),
      selectedAudioCameraId,
      selectedAudioTrackIndex,
    );
    if (idx >= 0 && hls.audioTrack !== idx) hls.audioTrack = idx;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAudioCameraId, selectedAudioTrackIndex]);

  return { connecting, error, hlsRef };
}
