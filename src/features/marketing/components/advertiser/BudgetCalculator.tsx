'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { useFormatter, useTranslations } from 'next-intl';
import { LandingFacts, LandingLead, LandingSection, LandingTitle } from '@/features/marketing/components/landing';
import { affordableUnits, type BillingModel } from './utils/affordable-units';
import styles from './BudgetCalculator.module.scss';

// Money in centavos, as the calculation needs it. The bid range is in centavos too: 0,40 to 3,00 by 0,10 and 8 to 40 by 1.
const BALANCE = { min: 5000, max: 200000, step: 5000, initial: 20000 };
const BID: Record<BillingModel, { min: number; max: number; step: number; initial: number }> = {
  CPC: { min: 40, max: 300, step: 10, initial: 70 },
  CPM: { min: 800, max: 4000, step: 100, initial: 1400 },
};

export function BudgetCalculator() {
  const t = useTranslations('beAdvertiser.budget');
  const format = useFormatter();
  const [model, setModel] = useState<BillingModel>('CPC');
  const [balanceCents, setBalanceCents] = useState(BALANCE.initial);
  const [bids, setBids] = useState<Record<BillingModel, number>>({ CPC: BID.CPC.initial, CPM: BID.CPM.initial });

  const bidCents = bids[model];
  const units = affordableUnits({ balanceCents, bidCents, model });
  const money = (cents: number) => format.number(cents / 100, { style: 'currency', currency: 'BRL' });

  return (
    <LandingSection>
      <LandingTitle>{t('title')}</LandingTitle>
      <div className={styles.calc}>
        <fieldset className={styles.fields}>
          <legend className={styles.legend}>{t('payFor')}</legend>
          <div className={styles.pick}>
            <button type="button" className={styles.option} aria-pressed={model === 'CPC'} onClick={() => setModel('CPC')}>
              {t('cpc')}
              <span>{t('cpcHint')}</span>
            </button>
            <button type="button" className={styles.option} aria-pressed={model === 'CPM'} onClick={() => setModel('CPM')}>
              {t('cpm')}
              <span>{t('cpmHint')}</span>
            </button>
          </div>
          <label htmlFor="budget-balance" className={styles.field}>
            <span>
              {t('balance')} <output>{money(balanceCents)}</output>
            </span>
            <input
              id="budget-balance"
              type="range"
              className={styles.range}
              min={BALANCE.min}
              max={BALANCE.max}
              step={BALANCE.step}
              value={balanceCents}
              aria-valuetext={money(balanceCents)}
              onChange={(e) => setBalanceCents(Number(e.target.value))}
            />
          </label>
          <label htmlFor="budget-bid" className={styles.field}>
            <span>
              {model === 'CPC' ? t('bidCpc') : t('bidCpm')} <output>{money(bidCents)}</output>
            </span>
            <input
              id="budget-bid"
              type="range"
              className={styles.range}
              min={BID[model].min}
              max={BID[model].max}
              step={BID[model].step}
              value={bidCents}
              aria-valuetext={money(bidCents)}
              onChange={(e) => setBids({ ...bids, [model]: Number(e.target.value) })}
            />
          </label>
        </fieldset>
        <div>
          <LandingLead>{t('upTo')}</LandingLead>
          <p className={clsx(styles.result, units >= 10000 && styles.long)} aria-live="polite">
            {format.number(units)}
          </p>
          <LandingLead>{`${model === 'CPC' ? t('clicks') : t('views')}. ${t('note')}`}</LandingLead>
        </div>
      </div>
      <LandingFacts items={t.raw('facts')} className={styles.facts} />
    </LandingSection>
  );
}
