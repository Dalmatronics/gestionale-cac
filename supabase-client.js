// Configurazione Supabase condivisa da tutte le pagine.
// Se cambi progetto o rigeneri le key, aggiorna solo qui.

const SUPABASE_URL_PRODUZIONE = "https://sjzdbhbkhchsioftlwjp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable__k8biF2fVay0v1qaL8W2jA_tnwM1lBo";

// Sviluppo: il database locale (npx supabase start nel progetto ecommerce) si
// usa solo aprendo il gestionale da localhost con ?db=locale; la scelta vale
// per la scheda del browser finché resta aperta. In ogni altro caso si usa
// il database di produzione.
const SUPABASE_LOCALE = {
  url: "http://127.0.0.1:54321",
  key: "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH", // chiave standard del Supabase locale
};
const DB_LOCALE = ["localhost", "127.0.0.1"].includes(location.hostname) && (
  new URLSearchParams(location.search).get("db") === "locale" || sessionStorage.getItem("db") === "locale"
);
if (DB_LOCALE) sessionStorage.setItem("db", "locale");

const SUPABASE_URL = DB_LOCALE ? SUPABASE_LOCALE.url : SUPABASE_URL_PRODUZIONE;
const sb = DB_LOCALE
  ? supabase.createClient(SUPABASE_LOCALE.url, SUPABASE_LOCALE.key)
  : supabase.createClient(SUPABASE_URL_PRODUZIONE, SUPABASE_PUBLISHABLE_KEY);

if (DB_LOCALE) {
  document.addEventListener("DOMContentLoaded", () => {
    const banda = document.createElement("div");
    banda.textContent = "DATABASE LOCALE DI SVILUPPO — i dati non sono quelli reali. Chiudi la scheda per tornare alla produzione.";
    banda.style.cssText = "position:sticky;top:0;z-index:9999;background:#b3261e;color:#fff;font:600 14px system-ui;padding:8px 12px;text-align:center";
    document.body.prepend(banda);
  });
}
