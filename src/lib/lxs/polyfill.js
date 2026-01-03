//🧵 String.prototype.padStart Polyfill
if (!String.prototype.padStart) {
  String.prototype.padStart = function padStart(targetLength, padString) {
    targetLength = targetLength >> 0; // 转为整数
    padString = String(typeof padString !== "undefined" ? padString : " ");
    if (this.length >= targetLength) {
      return String(this);
    } else {
      var pad = "";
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
  Array.isArray = function (arg) {
    return Object.prototype.toString.call(arg) === "[object Array]";
  };
}
