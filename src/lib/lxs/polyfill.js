//🧵 String.prototype.padStart Polyfill
if (!String.prototype.padStart) {
  String.prototype.padStart = function padStart(targetLength, padString) {
    targetLength = targetLength >> 0; // 转为整数
    padString = String(typeof padString !== 'undefined' ? padString : ' ');
    if (this.length >= targetLength) {
      return String(this);
    } else {
      var pad = '';
      var len = targetLength - this.length;
      while (pad.length < len) {
        pad += padString;
      }
      return pad.slice(0, len) + String(this);
    }
  };
}
// 📦 Array.isArray Polyfill
if (!Array.isArray) {
  // @ts-ignore
  Array.isArray = function (arg) {
    return Object.prototype.toString.call(arg) === '[object Array]';
  };
}

if (!String.prototype.includes)
  String.prototype.includes = function (s) {
    return this.indexOf(s) !== -1;
  };

if (!IDBObjectStore.prototype.getAll)
  // @ts-ignore
  IDBObjectStore.prototype.getAll = function () {
    var out = {};
    var cur = this.openCursor();
    var all = [];
    cur.onsuccess = function () {
      var res = cur.result;
      if (res) {
        all.push(res.value);
        res.continue();
      } else {
        out.result = all;
        if (out.onsuccess) out.onsuccess();
      }
    };
    cur.onerror = function () {
      out.error = cur.error;
      if (out.onerror) out.onerror();
    };
    return out;
  };

// Array.prototype.findIndex polyfill
// ES6: https://tc39.es/ecma262/#sec-array.prototype.findindex
if (!Array.prototype.findIndex) {
  Object.defineProperty(Array.prototype, 'findIndex', {
    value: function (predicate, thisArg) {
      if (this == null) {
        throw new TypeError('"this" is null or not defined');
      }
      if (typeof predicate !== 'function') {
        throw new TypeError('predicate must be a function');
      }

      var o = Object(this);
      var len = o.length >>> 0;

      for (var i = 0; i < len; i++) {
        if (predicate.call(thisArg, o[i], i, o)) {
          return i;
        }
      }
      return -1;
    },
    configurable: true,
    writable: true,
  });
}

// Object.assign polyfill
// ES6: https://tc39.es/ecma262/#sec-object.assign
if (typeof Object.assign !== 'function') {
  Object.defineProperty(Object, 'assign', {
    value: function (target) {
      if (target == null) {
        throw new TypeError('Cannot convert undefined or null to object');
      }

      var to = Object(target);

      for (var index = 1; index < arguments.length; index++) {
        var nextSource = arguments[index];
        if (nextSource != null) {
          for (var key in nextSource) {
            if (Object.prototype.hasOwnProperty.call(nextSource, key)) {
              to[key] = nextSource[key];
            }
          }

          // 处理可枚举的 symbol 属性（如果环境支持）
          // if (Object.getOwnPropertySymbols) {
          //   var symbols = Object.getOwnPropertySymbols(nextSource);
          //   for (var i = 0; i < symbols.length; i++) {
          //     var symbol = symbols[i];
          //     if (
          //       Object.prototype.propertyIsEnumerable.call(nextSource, symbol)
          //     ) {
          //       to[symbol] = nextSource[symbol];
          //     }
          //   }
          // }
        }
      }

      return to;
    },
    writable: true,
    configurable: true,
  });
}

if (!String.prototype.startsWith) {
  String.prototype.startsWith = function (search, pos) {
    pos = pos || 0;
    return this.substring(pos, pos + search.length) === search;
  };
}
