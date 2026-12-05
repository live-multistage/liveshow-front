// Reference ffmpeg command for integrators (SDD edge-ladder §6.1): one SRT
// connection, one MPEG-TS, four H.264 tracks with the same fixed 2 s GOP and
// keyframes forced at the same instants, so the ladder contract (C1–C7)
// holds. Track 0 is the tallest because LL-HLS serves only the first track.
export function buildFfmpegReferenceCommand(srtUrl: string): string {
  return [
    'ffmpeg -re -i <entrada> \\',
    '  -filter_complex "[0:v]split=4[a][b][c][d];[a]scale=-2:1080[v0];[b]scale=-2:720[v1];[c]scale=-2:480[v2];[d]scale=-2:360[v3]" \\',
    '  -map "[v0]" -map "[v1]" -map "[v2]" -map "[v3]" -map 0:a \\',
    '  -c:v libx264 -profile:v high -preset veryfast -r 30 \\',
    '  -g 60 -keyint_min 60 -sc_threshold 0 -force_key_frames "expr:gte(t,n_forced*2)" \\',
    '  -b:v:0 5000k -b:v:1 2800k -b:v:2 1200k -b:v:3 700k \\',
    '  -c:a aac -b:a 160k \\',
    `  -f mpegts "${srtUrl}"`,
  ].join('\n');
}
