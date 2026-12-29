import puppeteer from "puppeteer";

// Poncho scrolls smoothly. A test that clicks or measures while the page still moves hits the wrong place,
// so every browser test runs as for a reader who asked for less motion.
const launch = puppeteer.launch.bind(puppeteer);
puppeteer.launch = (options = {}) => launch({ ...options, args: [...(options.args ?? []), "--force-prefers-reduced-motion"] });
