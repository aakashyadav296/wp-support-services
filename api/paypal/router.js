/* Minimal Express-compatible router (zero dependencies).
   Exposes the fragment the endpoints use: router.post(path, handler) and the
   router itself is a function(req, res, next) so it can be dropped straight
   into an existing Express app with app.use('/api/webhooks/paypal', router).
   The same module powers the standalone node:http server used for smoke tests.
   Path params: '/orders/:orderId/capture' -> req.params.orderId */
'use strict';

function Router() {
  const routes = [];
  const middlewares = [];

  function add(method) {
    return function (path, handler) {
      routes.push({ method: method.toUpperCase(), path, handler });
      return router;
    };
  }

  function handle(req, res, next) {
    let url = req.url || '/';
    if (url.indexOf('http') === 0) url = url.replace(/^https?:\/\/[^/]+/, '');
    const qIndex = url.indexOf('?');
    if (qIndex !== -1) url = url.slice(0, qIndex);
    if (!url) url = '/';

    for (const route of routes) {
      if (route.method !== (req.method || 'GET').toUpperCase()) continue;
      const keys = [];
      const pattern = route.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\/:([A-Za-z0-9_]+)/g, function (_m, k) { keys.push(k); return '(?:/([^/]+))'; })
        .replace(/^\//, '');
      const re = new RegExp('^/?' + pattern + '/?$');
      const m = url.match(re);
      if (m) {
        req.params = req.params || {};
        keys.forEach((k, i) => { req.params[k] = decodeURIComponent(m[i + 1] || ''); });
        return route.handler(req, res, next);
      }
    }
    if (next) return next();
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'not found' }));
  }

  const router = handle;
  router.post = add('post');
  router.get = add('get');
  router.put = add('put');
  router.use = function (mw) { middlewares.push(mw); return router; };
  router.routes = routes;
  return router;
}

module.exports = { Router };