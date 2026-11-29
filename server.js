require("./src/app").start();

// errors outside a page (background jobs) also email the administrators
process.on("unhandledRejection", (e) => { console.error(e); require("./src/alerts").serverError(e); });
