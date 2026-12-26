# Manual test checklist

Tick each box. If something looks wrong, note the step number and what you saw (a screenshot or the red text in the terminal helps).

## 0. Start
- [ ] Stop the dev server (Ctrl+C) and run `npm run dev`.
- [ ] Computer: open http://localhost:3000
- [ ] Phone (same Wi-Fi): open the **Network** address that `npm run dev` prints, e.g. `http://10.x.x.x:3000`. If login does not work on the phone, tell me.
- [ ] Keep the terminal visible: sign-up codes (OTP) are printed there while email is not set up.

## 1. Customer sign-up and login (use a second browser or a private window)
1. [ ] Register: name, 10-digit mobile, email → **Send OTP**. Expected: code appears in the terminal as `[DEV] OTP for ...`.
2. [ ] Type a wrong code. Expected: the 6 boxes shake and clear, "Wrong code".
3. [ ] Paste or type the right code → set a password → you are logged in on the home page.
4. [ ] Log out (Profile on phone, header on computer) and log in again with phone + password.
5. [ ] "Forgot password?" on the login page → code in terminal → new password works.

## 2. Home and menu
6. [ ] Home: logo floats with steam, headline appears word by word, dish photos scroll, category tiles pop in. Text says "Free home delivery on every order, or takeaway from the shop".
7. [ ] Menu: switch All / Veg / Non-Veg (highlight slides), category tabs (underline moves), search "fried", sort by price. The filter bar stays at the top when you scroll.
8. [ ] On a Half/Full dish pick Full, set quantity 2, tap **Add**. Expected: button turns green "✓ Added", the dish photo flies to the cart icon, cart count goes up.

## 3. Home delivery order
9. [ ] Cart: change quantities (numbers tick), remove an item (slides away). "Home delivery" selected at the top.
10. [ ] Try coupon `WRONG1`. Expected: box shakes, red message stays visible.
11. [ ] Try `WELCOME10` (first order, subtotal ₹150+). Expected: "🎉 Coupon applied · you save ₹X", total drops.
12. [ ] Checkout: add an address with pincode 410206 (one of the delivery areas). Expected: it is selected and glows.
13. [ ] Add an address with pincode 400001. Expected: greyed out, "we do not deliver..." and Place order explains why it is disabled if you pick it.
14. [ ] Pay: Cash on delivery → **Place order**. Expected: full-screen "Order placed!" with tick and confetti, then the tracking page.
15. [ ] Tracking page shows step 1 "Order placed".

## 4. Takeaway order
16. [ ] Add dishes → in Cart switch to **Takeaway**. Expected: no delivery line, "No delivery charge".
17. [ ] Checkout: shop address + Google Maps link shown, no address needed. Pick "In 30 min", payment "Pay at the shop" → Place order.
18. [ ] Tracking page shows pickup steps (Placed → Preparing → Ready for pickup → Picked up) and the pickup time.

## 5. Admin: live orders (log in as the admin, ideally on the computer)
19. [ ] Admin → **Live Orders**. Tap the "Order sound is OFF" banner / **Enable alerts**.
20. [ ] From the phone, place another order. Expected within ~10 s: sound loops, tab title flashes "(1) New Order", the card glows.
21. [ ] Tap **Acknowledge**. Expected: sound stops.
22. [ ] Delivery order: Start preparing → Out for delivery → Mark delivered. Check the customer's tracking page updates (within 15 s).
23. [ ] Takeaway order: Start preparing → **Ready for pickup** (customer page shows the green "ready for pickup" panel) → **Mark picked up** (payment becomes "paid").
24. [ ] Cancel an order. Expected: confirm pop-up, card moves away; the coupon use and stock come back.
25. [ ] **Bill** opens in a new tab. Print on the 80mm printer and once on A4 (toggle at the top).

## 6. Admin: other pages
26. [ ] Dashboard numbers count up; Today's orders/sales match what you placed.
27. [ ] Daily report: Delivery vs Takeaway split, top dishes, Download CSV opens in Excel.
28. [ ] Inventory: untick "Available" on a dish → on the menu it shows "Sold out" and cannot be added. Tick it back.
29. [ ] Coupons: create one, edit it, switch it off; usage count updates after an order.
30. [ ] Settings: replace the sample pincodes with your real ones and **Save**. Switch "Shop is open" off → customers see "shop is closed" at checkout. Switch it back on.

## 7. Admin: Kitchen Stock
31. [ ] Kitchen Stock: 31 starter items, all LOW (quantity 0).
32. [ ] **⚖️ Adjust** Chicken to your real count (e.g. 12). Expected: bar fills, LOW badge goes if above the alert level.
33. [ ] **🛒 Purchase** 5 kg at ₹200 → stock 17, "Bought this month" ₹1000, cost per kg ₹200.
34. [ ] **🍳 Use** 100 kg → blocked ("Not enough stock"). Use 2 kg → 15.
35. [ ] **🕘 History** shows all three entries with your name and time.
36. [ ] **+ Add item** "Mushroom", kg, alert 1 → appears. **Delete** it → gone (no history). Delete Chicken → **archived**; turn on "Archived" and **Restore** it.
37. [ ] Dashboard shows "Kitchen stock running low" listing the items still at 0.

## 8. Phone layout
38. [ ] Customer pages: bottom tab bar (Home, Menu, Cart, Orders, Account) works; Cart and Checkout show the fixed total/checkout bar above it; nothing is hidden behind the bars.
39. [ ] Admin on the phone: ☰ opens the side menu, Live Orders shows status tabs, Kitchen Stock shows cards with the 4 buttons.

## 9. Should be blocked
40. [ ] Logged in as a customer, open `/admin` → sent back to the home page.
41. [ ] Logged out, open `/orders` → sent to login.
