'use client';

import { useState } from 'react';
import { Radio, Layers, Rss, Camera, Plug, ChevronDown, BookOpen } from 'lucide-react';
import styles from './StreamsHowItWorks.module.scss';

const CONCEPTS = [
  { icon: Radio, name: 'Transmissão', desc: 'O que o público assiste. Vem com o nome Transmissão principal; dá para mudar.' },
  { icon: Layers, name: 'Palco', desc: 'Agrupa as câmeras de um lugar do evento (ex.: Palco principal).' },
  { icon: Rss, name: 'Ângulo', desc: 'Opcional: separa as câmeras de um palco em grupos (ex.: Plateia).' },
  { icon: Camera, name: 'Câmera', desc: 'Recebe o sinal do encoder (OBS ou outro programa).' },
] as const;

const STEPS = [
  <>Selecione o <strong>evento</strong> no topo da tela.</>,
  <>Clique em <strong>Criar transmissão pronta</strong> e diga quantas câmeras. Os nomes vêm prontos.</>,
  <>Em cada câmera, abra <strong>Configurar envio</strong> e copie o servidor e a chave de transmissão para o encoder.</>,
  <>Clique em <strong>Preparar transmissão</strong>: o servidor passa a aceitar o sinal. O público ainda não vê nada.</>,
  <>Quando todas as câmeras estiverem recebendo, clique em <strong>Iniciar transmissão</strong>.</>,
] as const;

const OBS_STEPS = [
  <>Abra o OBS Studio e vá em <strong>Configurações → Transmissão</strong>.</>,
  <>Em <strong>Serviço</strong>, selecione <strong>Personalizado</strong>.</>,
  <>Cole o <strong>servidor</strong> no campo "Servidor".</>,
  <>Cole a <strong>chave de transmissão</strong> no campo "Chave de transmissão".</>,
  <>Clique em <strong>OK</strong> e depois em <strong>Iniciar transmissão</strong>.</>,
] as const;

export function StreamsHowItWorks({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={styles.panel}>
      <button
        className={styles.toggle}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <BookOpen size={14} className={styles.toggleIcon} />
        <span className={styles.toggleLabel}>COMO FUNCIONA</span>
        <span className={styles.toggleHint}>Transmissão › Palco › Câmera</span>
        <ChevronDown size={16} className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} />
      </button>

      {open && (
        <div className={styles.body}>
          {/* 1 — hierarquia */}
          <div className={styles.section}>
            <div className={styles.sectionLabel}>HIERARQUIA</div>
            <div className={styles.concepts}>
              {CONCEPTS.map((c, i) => {
                const Icon = c.icon;
                return (
                  <div key={c.name} className={styles.conceptWrap}>
                    <div className={styles.concept}>
                      <div className={styles.conceptIcon}>
                        <Icon size={16} />
                      </div>
                      <div className={styles.conceptName}>{c.name}</div>
                      <div className={styles.conceptDesc}>{c.desc}</div>
                    </div>
                    {i < CONCEPTS.length - 1 && <span className={styles.conceptArrow}>›</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2 — passo a passo */}
          <div className={styles.section}>
            <div className={styles.sectionLabel}>PASSO A PASSO</div>
            <ol className={styles.steps}>
              {STEPS.map((s, i) => (
                <li key={i} className={styles.step}>
                  <span className={styles.stepNum}>{i + 1}</span>
                  <span className={styles.stepText}>{s}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* 3 — conectar broadcaster */}
          <div className={styles.section}>
            <div className={styles.sectionLabel}>
              <Plug size={12} className={styles.sectionLabelIcon} />
              CONECTAR O ENCODER
            </div>
            <p className={styles.paragraph}>
              Cada câmera tem seu próprio <strong>servidor</strong> e <strong>chave de transmissão</strong>,
              no painel <strong>Configurar envio</strong> da câmera.
            </p>
            <div className={styles.obsCard}>
              <div className={styles.obsTitle}>OBS Studio</div>
              <ol className={styles.steps}>
                {OBS_STEPS.map((s, i) => (
                  <li key={i} className={styles.step}>
                    <span className={styles.stepNum}>{i + 1}</span>
                    <span className={styles.stepText}>{s}</span>
                  </li>
                ))}
              </ol>
            </div>
            <p className={styles.note}>
              Streamlabs, vMix e ffmpeg seguem o mesmo padrão: use o servidor e a chave nos campos
              equivalentes. Vazou uma chave? Use <strong>Trocar chave</strong> no painel da câmera: novas
              conexões com a chave antiga passam a ser recusadas na hora e uma transmissão ativa com ela é
              encerrada.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
