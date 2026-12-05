import { element } from '../lib/dom.js';
import { t } from '../lib/locale.js';
import { formatPrice } from '../lib/storefront.js';
import { paymentErrorMessage } from '../checkout/payment-errors.js';
import { secureURL } from '../checkout/payment-service.js';

export function createPaymentModal(checkout) {
  const dialog = element('dialog', 'payment-modal'); dialog.setAttribute('aria-labelledby', 'payment-modal-title');
  let opener, previousOverflow, method, update = () => {}, gatewayWindow = null, gatewayTimer;
  function close() { if (dialog.open) dialog.close(); }
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close(); } });
  dialog.addEventListener('close', () => { dialog.replaceChildren(); clearInterval(gatewayTimer); gatewayWindow = null; document.body.style.overflow = previousOverflow; if (opener?.isConnected && !opener.disabled) opener.focus(); });
  checkout.subscribe(state => { if (!dialog.open) return; if (!state.canPay || state.order.payment.method !== method) close(); else update(state); });
  function open(trigger) {
    const state = checkout.getState(); if (!state.canPay) return;
    if (dialog.open) return;
    opener = trigger; method = state.order.payment.method; dialog.dataset.paymentMethod = method;
    const simulation = state.paymentMode === 'simulation';
    const titles = { paypal: 'Pay with PayPal', zalopay: 'Pay with ZaloPay' };
    const header = element('div', 'payment-modal-header');
    const title = element('h2', '', t(titles[method])); title.id = 'payment-modal-title';
    const dismiss = element('button', 'payment-modal-close', '×'); dismiss.type = 'button'; dismiss.setAttribute('aria-label', t('Close')); dismiss.addEventListener('click', close);
    const heading = element('div', 'payment-modal-heading'); heading.append(title);
    header.append(heading, dismiss); dialog.append(header);
    const due = element('div', 'payment-modal-due'), dueLabel = element('span'), dueValue = element('strong'); due.append(dueLabel, dueValue); dialog.append(due);
    const formError = element('p', 'payment-form-error'); formError.setAttribute('role', 'alert'); formError.hidden = true;
    const status = element('p', 'payment-modal-status'); status.setAttribute('role', 'status');
    const action = element('button', 'button button-primary modal-pay'); action.type = 'button';
    const content = element('div', 'payment-modal-content'); dialog.append(content, formError, status, action);
    if (method === 'paypal') {
      // Redirect method: the customer approves the payment on PayPal's own page (new tab).
      const brand = element('img', 'paypal-modal-logo'); brand.src = `${'./'}assets/paypal.png`; brand.alt = 'PayPal'; brand.width = 360; brand.height = 91;
      content.append(brand, element('p', 'paypal-modal-note', t('You will finish the payment securely on PayPal.')));
      action.addEventListener('click', async () => {
        await checkout.startPayment(); const url = secureURL(checkout.getState().checkoutURL);
        if (url) { gatewayWindow = window.open(url, '_blank'); if (gatewayWindow) gatewayWindow.opener = null;
          clearInterval(gatewayTimer); gatewayTimer = setInterval(() => { if (gatewayWindow?.closed) { clearInterval(gatewayTimer); update(checkout.getState()); } }, 500); }
      });
    } else if (method === 'zalopay') {
      const steps = element('ol', 'zalopay-steps'); for (const text of ['Open ZaloPay','Open QR scanner','Scan and confirm']) steps.append(element('li','',t(text))); content.append(steps);
      const gateway = element('div', 'simulation-gateway'); gateway.hidden = true;
      const gatewayBrand = element('img', 'zalopay-gateway-logo'); gatewayBrand.src = `${'./'}assets/Zalopay-logo.png`; gatewayBrand.alt = 'ZaloPay';
      const back = element('button','button',t('Return to checkout')); back.type = 'button'; gateway.append(gatewayBrand, back); content.append(gateway);
      back.addEventListener('click', () => { gateway.hidden = true; action.hidden = false; update(checkout.getState()); action.focus(); });
      action.addEventListener('click', async () => {
        if (simulation) { gateway.hidden = false; action.hidden = true; back.focus(); if (checkout.getState().simulationStatus === 'idle') await checkout.startPayment(); }
        else {
          await checkout.startPayment(); const url = secureURL(checkout.getState().checkoutURL);
          if (url) { gatewayWindow = window.open(url, '_blank'); if (gatewayWindow) gatewayWindow.opener = null;
            clearInterval(gatewayTimer); gatewayTimer = setInterval(() => { if (gatewayWindow?.closed) { clearInterval(gatewayTimer); update(checkout.getState()); } }, 500); }
        }
      });
    }
    update = current => {
      const p = current.order.payment, pending = simulation ? current.simulationStatus === 'pending' : ['pending','awaiting_confirmation'].includes(p.status);
      dueLabel.textContent = t('Amount due now'); dueValue.textContent = formatPrice(p.amountDueNow,current.order.currency);
      formError.textContent = current.error ? t(paymentErrorMessage(current.error)) : ''; formError.hidden = !current.error;
      status.textContent = current.busy ? t('Processing…') : p.status === 'confirmed' ? t('Payment confirmed') : pending ? t('Waiting for payment confirmation') : '';
      action.textContent = t(current.busy ? 'Processing…' : method === 'zalopay' ? pending ? 'Reopen payment window' : 'Open payment window' : pending && !simulation ? 'Reopen payment window' : 'Continue to PayPal');
      action.disabled = current.busy || p.status === 'confirmed' || (method !== 'zalopay' && !(method === 'paypal' && !simulation) && pending);
    };
    previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; dialog.showModal(); update(state);
    dismiss.focus();
  }
  return { element: dialog, open };
}
