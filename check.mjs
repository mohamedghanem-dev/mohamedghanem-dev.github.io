import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844 });
await p.goto("http://127.0.0.1:5199/demo.html?lang=ar", { waitUntil: "networkidle0" });
await new Promise(r=>setTimeout(r,800));
console.log(await p.evaluate(() => ({
  ls: localStorage.getItem("plane_lang"),
  dir: document.documentElement.dir,
  lang: document.documentElement.lang,
  ph: document.querySelector("textarea")?.placeholder,
  nav: navigator.language,
})));
await b.close();
