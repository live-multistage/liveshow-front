import { test, expect, expectTypeOf } from 'vitest';
import { placeOrderSchema } from '../orders/schemas';
import type {
  AsaasSubaccountResponse,
  CreateAsaasSubaccountRequest,
  PaymentAction,
  PaymentOptionsResponse,
  PaymentProviderChoice,
} from './types';
import type { OrderView, PlaceOrderRequest } from '../orders/types';

test('placeOrderSchema accepts ASAAS with a Pix or card method', () => {
  expect(placeOrderSchema.safeParse({ provider: 'ASAAS', method: 'PIX' }).success).toBe(true);
  expect(placeOrderSchema.safeParse({ provider: 'ASAAS', method: 'CREDIT_CARD' }).success).toBe(true);
});

test('placeOrderSchema rejects an unknown method', () => {
  expect(placeOrderSchema.safeParse({ provider: 'ASAAS', method: 'BOLETO' }).success).toBe(false);
});

test('PaymentProviderChoice and PlaceOrderRequest carry ASAAS and an optional method', () => {
  expectTypeOf<PaymentProviderChoice>().toEqualTypeOf<'STRIPE' | 'GOOGLE_PLAY' | 'ASAAS'>();
  expectTypeOf<PlaceOrderRequest['method']>().toEqualTypeOf<'PIX' | 'CREDIT_CARD' | undefined>();
});

test('OrderView exposes the provider and method the order was placed with', () => {
  expectTypeOf<OrderView['provider']>().toEqualTypeOf<'STRIPE' | 'GOOGLE_PLAY' | 'ASAAS' | null>();
  expectTypeOf<OrderView['method']>().toEqualTypeOf<'PIX' | 'CREDIT_CARD' | null>();
});

test('PaymentOptionsResponse says which Asaas rails the cart may use', () => {
  const options: PaymentOptionsResponse = {
    stripe: true,
    play: null,
    asaas: { pix: true, card: false },
  };
  expect(options.asaas.pix).toBe(true);
  expect(options.asaas.card).toBe(false);
});

test('REDIRECT may carry an external reference; QR_CODE carries the Pix payload', () => {
  const redirect: PaymentAction = { type: 'REDIRECT', url: 'https://x', externalReference: 'pay-1' };
  const qr: PaymentAction = {
    type: 'QR_CODE',
    qrCodeImage: 'iVBORw0KGgo=',
    copyPaste: '00020126',
    expiresAt: '2026-12-12T12:00:00.000Z',
    externalReference: 'pay-2',
  };
  expect(redirect.type).toBe('REDIRECT');
  expect(qr.type === 'QR_CODE' && qr.copyPaste).toBe('00020126');
});

test('subaccount types mirror the create and get endpoints', () => {
  const body: CreateAsaasSubaccountRequest = {
    name: 'Produtora X',
    email: 'fin@x.io',
    cpfCnpj: '12345678000195',
    companyType: 'LIMITED',
    mobilePhone: '11999999999',
    address: 'Rua A',
    addressNumber: '10',
    province: 'Centro',
    postalCode: '01000000',
    incomeValue: 50000,
  };
  const response: AsaasSubaccountResponse = {
    status: 'PENDING_APPROVAL',
    walletIdMasked: '••••9f3a',
    createdAt: '2026-12-12T12:00:00.000Z',
  };
  expect(body.companyType).toBe('LIMITED');
  expect(response.status).toBe('PENDING_APPROVAL');
});
