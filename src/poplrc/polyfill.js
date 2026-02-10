// for lrc-file-parser.min.js
if (!Object.keys) {
  Object.keys = function (obj) {
    var arr = [];
    for (var key in obj) {
      arr.push(key);
    }
    return arr;
  };
}
if (!Object.values) {
  Object.values = function (obj) {
    var res = [];
    for (var key in obj) {
      res.push(obj[key]);
    }
    return res;
  };
}
if (!Math.trunc) {
  Math.trunc = function (x) {
    return x < 0 ? Math.ceil(x) : Math.floor(x);
  };
}
if (!Number.isNaN) {
  Number.isNaN = function (x) {
    return x !== x;
  };
}
