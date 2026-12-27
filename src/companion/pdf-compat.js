// PDF.js needs this in both the page and its dedicated worker on older Android WebViews.
if (typeof Promise.withResolvers !== 'function') {
  Object.defineProperty(Promise, 'withResolvers', {
    configurable: true,
    writable: true,
    value: function withResolvers() {
      let resolve, reject;
      const promise = new this((ok, fail) => { resolve = ok; reject = fail; });
      return { promise, resolve, reject };
    },
  });
}
