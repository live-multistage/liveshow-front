import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';
import { httpClient } from '@/lib/http/client';
import { checkoutService } from './checkout.service';

// Attribution is not a call argument — it rides every request as x-attribution-*
// headers set by the shared interceptor. This guards the free-ticket claim
// specifically: dropping it would silently erase free-event conversions from
// ad reporting, with no error anywhere.
describe('checkoutService.claimFreeTicket', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  it('posts the ticket product id with the captured attribution headers', async () => {
    sessionStorage.setItem(
      'ls_attribution',
      JSON.stringify({
        channel: 'OTHER',
        utmSource: 'meta',
        utmMedium: 'paid',
        utmCampaign: 'summer',
        referrerHost: 'facebook.com',
      }),
    );

    let sent: Parameters<AxiosAdapter>[0] | undefined;
    const order = { id: 'order-1', code: '#LS-000001' };
    httpClient.defaults.adapter = (async (config) => {
      sent = config;
      return { data: { order, granted: true }, status: 201, statusText: 'Created', headers: {}, config };
    }) as AxiosAdapter;

    await expect(checkoutService.claimFreeTicket('tp-free')).resolves.toEqual({ order, granted: true });

    expect(sent?.url).toBe('/orders/free-ticket');
    expect(JSON.parse(sent?.data as string)).toEqual({ ticketProductId: 'tp-free' });
    expect(sent?.headers.get('x-attribution-channel')).toBe('OTHER');
    expect(sent?.headers.get('x-attribution-source')).toBe('meta');
    expect(sent?.headers.get('x-attribution-medium')).toBe('paid');
    expect(sent?.headers.get('x-attribution-campaign')).toBe('summer');
    expect(sent?.headers.get('x-attribution-referrer')).toBe('facebook.com');
  });
});

describe('checkoutService.placeOrder', () => {
  const originalAdapter = httpClient.defaults.adapter;

  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  it('posts to /orders with the payload and the captured attribution headers', async () => {
    sessionStorage.setItem(
      'ls_attribution',
      JSON.stringify({
        channel: 'OTHER',
        utmSource: 'meta',
        utmMedium: 'paid',
        utmCampaign: 'summer',
        referrerHost: 'facebook.com',
      }),
    );

    let sent: Parameters<AxiosAdapter>[0] | undefined;
    const response = {
      order: { id: 'order-1', code: '#LS-000001' },
      payment: { id: 'pay-1', action: { type: 'REDIRECT', url: 'https://stripe.test/session' } },
    };
    httpClient.defaults.adapter = (async (config) => {
      sent = config;
      return { data: response, status: 201, statusText: 'Created', headers: {}, config };
    }) as AxiosAdapter;

    await expect(
      checkoutService.placeOrder({ provider: 'STRIPE', couponCode: 'SUMMER10' }, 'idem-key-0123456789'),
    ).resolves.toEqual(response);

    expect(sent?.url).toBe('/orders');
    expect(JSON.parse(sent?.data as string)).toEqual({ provider: 'STRIPE', couponCode: 'SUMMER10' });
    // The whole point of the key: it has to leave the browser on the request
    // that opens the checkout, or the server cannot dedupe a second submit.
    expect(sent?.headers.get('Idempotency-Key')).toBe('idem-key-0123456789');
    expect(sent?.headers.get('x-attribution-channel')).toBe('OTHER');
    expect(sent?.headers.get('x-attribution-source')).toBe('meta');
    expect(sent?.headers.get('x-attribution-medium')).toBe('paid');
    expect(sent?.headers.get('x-attribution-campaign')).toBe('summer');
    expect(sent?.headers.get('x-attribution-referrer')).toBe('facebook.com');
  });
});

describe('checkoutService.listPaymentMethods', () => {
  const originalAdapter = httpClient.defaults.adapter;
  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter;
  });

  // The endpoint now answers { methods, mobileCheckout } so one request can
  // serve the app's gate too. The web only ever wanted the catalog.
  it('unwraps the methods array out of the response envelope', async () => {
    const methods = [{ id: 'CREDIT_CARD', displayName: 'Cartão de crédito', type: 'CREDIT_CARD', provider: 'STRIPE' }];
    httpClient.defaults.adapter = (async (config) => ({
      data: { methods, mobileCheckout: { enabled: false, reason: 'PLATFORM' } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })) as AxiosAdapter;

    await expect(checkoutService.listPaymentMethods()).resolves.toEqual(methods);
  });
});

describe('checkoutService Asaas endpoints', () => {
  afterEach(() => vi.restoreAllMocks());

  it('getPaymentOptions GETs /orders/payment-options and returns the body', async () => {
    const body = { stripe: false, play: null, asaas: { pix: true, card: false } };
    const get = vi.spyOn(httpClient, 'get').mockResolvedValue({ data: body });
    await expect(checkoutService.getPaymentOptions()).resolves.toEqual(body);
    expect(get).toHaveBeenCalledWith('/orders/payment-options');
  });

  it('getPaymentOptions sends the applied coupon, so the Asaas margin check sees the discount', async () => {
    const get = vi.spyOn(httpClient, 'get').mockResolvedValue({ data: {} });
    await checkoutService.getPaymentOptions('SAVE10');
    expect(get).toHaveBeenCalledWith('/orders/payment-options?couponCode=SAVE10');
  });

  it('getPaymentAction GETs the order payment action', async () => {
    const get = vi.spyOn(httpClient, 'get').mockResolvedValue({ data: { type: 'QR_CODE' } });
    await checkoutService.getPaymentAction('o1');
    expect(get).toHaveBeenCalledWith('/orders/o1/payment-action');
  });
});
