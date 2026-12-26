# WhatsApp setup

Optional. With no WhatsApp keys in `.env` the app works normally, just without WhatsApp messages. Payment is cash or UPI on delivery, or pay at the shop.

## WhatsApp notifications (Meta WhatsApp Cloud API)

1. Meta Business account > developers.facebook.com > create an app > add **WhatsApp**. Note the **Phone number ID** and create a **permanent access token** (System User).
2. `.env`:
   ```
   WHATSAPP_TOKEN=...
   WHATSAPP_PHONE_NUMBER_ID=...
   ADMIN_WHATSAPP_NUMBER=9XXXXXXXXX      # shop owner, gets new-order messages
   WHATSAPP_APP_SECRET=...               # App settings > Basic > App secret
   WHATSAPP_VERIFY_TOKEN=any-text-you-invent
   ```
3. Webhook (delivery status): app > WhatsApp > Configuration. Callback URL `https://YOUR-SITE/api/whatsapp/webhook`, verify token = `WHATSAPP_VERIFY_TOKEN`, subscribe to **messages**.
4. Create the message templates below in WhatsApp Manager (category **Utility**, language **English**) and wait for approval. Until a template is approved, sends for it fail and are logged as failed (orders are never affected).
5. In Admin > Settings you can switch each message type on or off and see the recent message log.

Customer templates take 5 variables: `{{1}}` name, `{{2}}` bill no, `{{3}}` items, `{{4}}` total, `{{5}}` tracking link.

| Template name | Body |
|---|---|
| `order_placed_customer` | Hi {{1}}, thank you for ordering from Maharaja Chinese Food Court. Your bill no is {{2}}. Items: {{3}}. Total: Rs {{4}}. Track your order here: {{5}} We will keep you updated. |
| `order_preparing` | Hi {{1}}, your order {{2}} is now being prepared. Items: {{3}}. Total: Rs {{4}}. Track it here: {{5}} Thank you for your patience. |
| `order_out_for_delivery` | Hi {{1}}, your order {{2}} is out for delivery. Items: {{3}}. Total: Rs {{4}}. Track it here: {{5}} Please keep your phone handy. |
| `order_delivered` | Hi {{1}}, your order {{2}} has been delivered. Items: {{3}}. Total: Rs {{4}}. Bill: {{5}} Thank you, visit again. |
| `order_cancelled` | Hi {{1}}, your order {{2}} has been cancelled. Items: {{3}}. Amount: Rs {{4}}. Details: {{5}} Any online payment will be refunded. Call 8828032630 for help. |
| `order_ready_for_pickup` | Hi {{1}}, your takeaway order {{2}} is ready for pickup. Items: {{3}}. Total: Rs {{4}}. Details: {{5}} Please collect it from Maharaja Chinese Food Court, Sector-5A, Karanjade. |

Bill picture template (category Utility). It is only sent when `WHATSAPP_SEND_BILL_IMAGE=true` in `.env` (and the Settings switch is on); the free 📲 button works either way. Header: **Image**. Body, 3 variables:

| Name | Body |
|---|---|
| `bill_receipt` | Hi {{1}}, thank you for choosing Maharaja Chinese Food Court. Your bill no {{2}} for Rs {{3}} is attached. Visit again! |

Shop owner template, 6 variables: `{{1}}` bill no, `{{2}}` customer, `{{3}}` phone, `{{4}}` items, `{{5}}` total, `{{6}}` payment.

| Template name | Body |
|---|---|
| `order_placed_admin` | New order {{1}} from {{2}}, phone {{3}}. Items: {{4}}. Total: Rs {{5}}. Payment: {{6}}. Please open the live orders page to accept it. |

Notes:
- If Meta rejects a template, adjust the wording (variables cannot start or end the text) but keep the same number and order of variables. Different names can be set with `WA_TPL_*` env variables (see `lib/notify.js`).
- Template messages are billed by Meta per conversation.
- The tracking link uses `NEXTAUTH_URL`, so it must be your real public URL in production.
