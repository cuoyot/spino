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

// PDF.js trims the font metadata buffer before passing it to the renderer.
if (typeof ArrayBuffer.prototype.transferToFixedLength !== 'function') {
  Object.defineProperty(ArrayBuffer.prototype, 'transferToFixedLength', {
    configurable: true,
    writable: true,
    value: function transferToFixedLength(length = this.byteLength) {
      const result = new ArrayBuffer(length);
      new Uint8Array(result).set(new Uint8Array(this, 0, Math.min(this.byteLength, result.byteLength)));
      structuredClone(null, { transfer: [this] });
      return result;
    },
  });
}
