## PR Review — PR 1: Cart Totals with Tax and Discount Codes

### Summary

Good direction, but **two correctness bugs block merge**. Tests also have a likely regression.

---

### Findings

**Bugs (block merge)**

1. **`src/cart.js` — `applyDiscount` will throw at runtime.** `DISCOUNTS` is used but never imported. `src/discounts.js` exists but `cart.js` has no `require('./discounts')`.

2. **`src/cart.js:totalPrice` — breaking `qty` change with no default.** The old code summed `item.price`; the new code multiplies `item.price * item.qty`. Items without `qty` produce `NaN`. The existing test (items with only `price`) almost certainly fails. Fix: use `item.qty ?? 1`.

3. **`applyDiscount` data-model mismatch.** It reads/writes `cart.total`, but the rest of the module has no `total` field — totals are computed by `totalPrice`. Applying a discount to `undefined` produces `NaN`.

4. **Discount semantics ambiguous.** `WELCOME10 = 10` and `SPRING25 = 25` look like percentages by name but are subtracted as flat amounts. Pick one and document it.

**Test gaps**

- The pre-existing `totalPrice` test is likely broken (items lack `qty` — now returns `NaN`).
- No tests for `applyDiscount`: happy path, unknown code, `cart.total` undefined.
- No test for default `qty`-missing path or the no-options `totalPrice` call.

**Docs**

- `README.md` example will now produce `NaN` because the sample item has no `qty`.
- No docs for the new `includeTax`/`taxRate` options or for `applyDiscount`.

---

### Required fixes before merge

1. Add `const DISCOUNTS = require('./discounts');` to `cart.js`.
2. Change `item.price * item.qty` → `item.price * (item.qty ?? 1)` to preserve backward compatibility.
3. Reconcile `applyDiscount` against the cart's actual data model (should it call `totalPrice` and subtract, or carry a `discountCode` on the cart?).
4. Clarify whether discount values are flat amounts or percentages.
5. Update the README example to include `qty`, and add docs for new API surface.
