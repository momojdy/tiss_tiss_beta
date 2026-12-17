/* Optional fixtures for the existing disposable Goodies Auth and PostgREST runner. */
const assert = require('node:assert/strict');
const catalogue = require('../tests/qa/fixtures/goodies-fulfillment.json');

module.exports = async function verifyFulfillment({
  actors, anonymous, pg, scenario, report, call, denied, rows,
  productArgs, checkout, deliveryCheckout,
}) {
  assert.equal(report.productionContacted, false);
  const { customer, vendor, superAdmin, restrictedStaff, otherCustomer, otherVendor, courier } = actors;
  const results = [];
  report.fulfillmentFixtures = results;
  for (const fixture of catalogue.cases) {
    await scenario('Fulfillment fixture ' + fixture.key + ' reconciles across four roles', async () => {
      const productId = await call(vendor, 'goodies_vendor_save_product', {
        ...productArgs,
        p_name: fixture.product,
        p_description: fixture.description,
        p_price: 2,
        p_stock: 4,
      });
      assert.deepEqual(await rows({ sdk: anonymous }, 'goodies_products', 'id', 'id', productId), []);
      await call(superAdmin, 'goodies_admin_review_product', {
        p_product_id: productId, p_status: 'approved', p_note: null,
      });
      await call(vendor, 'goodies_vendor_set_product_availability', {
        p_business: productArgs.p_business, p_id: productId, p_available: true,
      });
      assert.deepEqual(await rows({ sdk: anonymous }, 'goodies_products', 'id', 'id', productId), [{ id: productId }]);

      const key = 'wp07:' + fixture.id;
      const orderPayload = fixture.variant === 'pickup' ? checkout(key) : deliveryCheckout(key);
      const total = 2 + orderPayload.p_delivery_fee + orderPayload.p_service_fee;
      const placed = await call(customer, 'place_goodies_order_with_payment_once', {
        ...orderPayload,
        p_items: [{ id: productId, k: productId, p: 2, q: 1, options: { size: null, drink: false, discount_pct: 0 } }],
        p_subtotal: 2,
        p_total: total,
      });
      const orderId = placed[0].id;
      assert.match(orderId, /^[0-9a-f-]{36}$/);
      await call(vendor, 'accept_goodies_order', { p_order_id: orderId });
      for (const state of ['preparing', 'ready']) {
        await call(vendor, 'set_goodies_order_status', { p_order_id: orderId, p_status: state });
      }

      let status = 'completed';
      if (fixture.variant === 'pickup') {
        await call(vendor, 'set_goodies_order_status', { p_order_id: orderId, p_status: status });
      } else if (fixture.variant === 'platform-courier') {
        await call(courier, 'goodies_set_courier_availability', { p_is_available: true, p_accepts_cash_on_delivery: false });
        await call(vendor, 'goodies_assign_courier', { p_order_id: orderId, p_courier_id: courier.id });
        await call(courier, 'goodies_courier_respond_assignment', { p_order_id: orderId, p_accept: true });
        for (const state of ['picked_up', 'delivered']) {
          await call(courier, 'goodies_courier_update_delivery_status', { p_order_id: orderId, p_status: state });
        }
      } else {
        await call(vendor, 'goodies_assign_own_driver', {
          p_order_id: orderId, p_driver_name: 'Synthetic own driver', p_driver_phone: '50937000000',
        });
        status = 'picked_up';
      }

      const fields = 'id,status,total,payment_status';
      const [buyer] = await rows(customer, 'goodies_orders', fields, 'id', orderId);
      const [business] = await rows(vendor, 'goodies_orders', fields, 'id', orderId);
      const adminPage = await call(superAdmin, 'goodies_admin_orders_page', { p_offset: 0, p_limit: 100 });
      const admin = adminPage.find(order => order.id === orderId);
      const database = JSON.parse(pg("select row_to_json(o) from (select " + fields +
        " from public.goodies_orders where id='" + orderId + "') o"));
      const expected = { id: orderId, status, total, payment_status: 'paid' };
      for (const projection of [buyer, business, admin, database]) {
        assert.ok(projection, 'Missing order readback: ' + orderId);
        const { id, status, total, payment_status } = projection;
        assert.deepEqual({ id, status, total: Number(total), payment_status }, expected);
      }
      assert.deepEqual(await rows(otherCustomer, 'goodies_orders', 'id', 'id', orderId), []);
      assert.deepEqual(await rows(otherVendor, 'goodies_orders', 'id', 'id', orderId), []);
      await denied(restrictedStaff, 'goodies_admin_orders_page', { p_offset: 0, p_limit: 100 }, ['42501']);
      results.push({ fixtureId: fixture.id, variant: fixture.variant, productId, orderId, status, total });
    });
  }
  assert.equal(new Set(results.map(item => item.orderId)).size, catalogue.cases.length);
};
