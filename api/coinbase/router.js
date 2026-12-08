'use strict';

/* Coinbase Commerce webhook router — Express-compatible middleware.
   Mount with: app.use('/api/coinbase', require('./api/coinbase/router')(opts));
   Requires raw body for signature verification:
     app.use('/api/coinbase', express.raw({ type: 'application/json' }), require('./api/coinbase/router')(opts)); */

function Router() {
  const routes = { get: [], post: [], put: [], patch: [], delete: [] };
  const router = (req, res, next) => {
    const method = (req.method || '').toLowerCase();
    const list = routes[method] || [];
    for (let i = 0; i < list.length; i++) {
      const { pattern, handler } = list[i];
      const match = matchRoute(pattern, req.path || req.url);
      if (match) {
        req.params = match.params;
        return handler(req, res, next);
      }
    }
    next();
  };
  ['get', 'post', 'put', 'patch', 'delete'].forEach(m => {
    router[m] = (pattern, handler) => { routes[m].push({ pattern, handler }); return router; };
  });
  router.use = (middleware) => { /* middleware chain not implemented; keep simple */ return router; };
  return router;
}

function matchRoute(pattern, path) {
  const regexPattern = pattern
    .replace(/:([^/]+)/g, '(?<$1>[^/]+)')
    .replace(/\//g, '\\/');
  const regex = new RegExp('^' + regexPattern + '$');
  const match = path.match(regex);
  if (!match) return null;
  const params = {};
  if (match.groups) Object.assign(params, match.groups);
  return { params };
}

module.exports = { Router };