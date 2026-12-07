/**
 * Facebook Post Heading Injector v2.2
 * Lisää h5-tason otsikkoroolin jokaiseen julkaisutekstiin.
 * Käyttäjä voi navigoida julkaisutekstien välillä NVDA:n H-näppäimellä
 * (tai 5-näppäimellä, jolloin vain julkaisutekstit).
 *
 * Perustuu Facebookin DOM-analyyseihin 3.12.2026:
 *  - julkaisu on [role="article"], jonka sisällä tekijän nimi on h4-otsikossa
 *  - julkaisuteksti on div.x126k92a -elementissä
 *    (tai data-ad-*-message -attribuutilla merkityssä elementissä)
 *  - jaetussa julkaisussa on kaksi tekstiä: jakajan teksti ja jaetun
 *    julkaisun teksti. Molemmat merkitään otsikoiksi.
 *  - Facebook merkitsee jaetun julkaisun tekijän nimen omaksi h5-otsikokseen.
 *    Se poistetaan otsikkotasolta, jotta h5-otsikot ovat vain julkaisutekstejä.
 *  - julkaisu, jossa ei ole tekstiä (pelkkä kuva tai video), ei saa otsikkoa.
 *
 * Facebook on yhden sivun sovellus ja tyhjentää näkyvistä poistuneet
 * julkaisut. Siksi sivua tarkkaillaan jatkuvasti, ja otsikot lisätään aina,
 * kun julkaisun sisältö ilmestyy.
 */

(function () {
  'use strict';

  const PROCESSED_ATTR = 'data-facebook-h5';

  const TEXT_SELECTOR =
    '[data-ad-rendering-role="story_message"], [data-ad-preview="message"], ' +
    '[data-ad-comet-preview="message"], div.x126k92a';

  /** Kuuluuko elementti juuri tähän julkaisuun (eikä esim. sen sisällä olevaan kommenttiin) */
  function ownedBy(el, article) {
    return el.closest('[role="article"]') === article;
  }

  function isExcluded(el) {
    return el.closest('h1, h2, h3, h4, h5, h6, a, [role="button"], [role="link"], [role="toolbar"]') !== null;
  }

  /** Ylimmän tason julkaisu, jolla on tekijäotsikko (h4) */
  function isPost(article) {
    if (article.parentElement && article.parentElement.closest('[role="article"]')) return false;
    const h4 = article.querySelector('h4');
    return h4 !== null && ownedBy(h4, article);
  }

  /** Etsii julkaisun kaikki tekstielementit (myös jaetun julkaisun tekstin) */
  function findPostTexts(article) {
    const result = [];
    article.querySelectorAll(TEXT_SELECTOR).forEach(el => {
      if (!ownedBy(el, article)) return;
      if (el.getAttribute(PROCESSED_ATTR) !== '1' && isExcluded(el)) return;
      if (!el.textContent.trim()) return;
      // Ei sisäkkäisiä otsikoita: ohitetaan, jos jo valittu elementti sisältää tämän
      if (result.some(other => other.contains(el))) return;
      result.push(el);
    });
    return result;
  }

  function markHeading(el) {
    if (el.getAttribute(PROCESSED_ATTR) === '1') return;
    el.setAttribute('role', 'heading');
    el.setAttribute('aria-level', '5');
    el.setAttribute(PROCESSED_ATTR, '1');
  }

  /** Facebookin oma h5 (jaetun julkaisun tekijä) pois otsikkotasolta */
  function demoteAuthorHeadings(article) {
    article.querySelectorAll('h5:not([role])').forEach(h5 => {
      if (!ownedBy(h5, article)) return;
      h5.setAttribute('role', 'none');
    });
  }

  function processArticle(article) {
    if (!isPost(article)) return;
    demoteAuthorHeadings(article);
    findPostTexts(article).forEach(markHeading);
  }

  function processAll() {
    document.querySelectorAll('[role="article"]').forEach(processArticle);
  }

  // Sivu muuttuu jatkuvasti selattaessa. Muutokset kootaan yhteen
  // käsittelyyn ruudunpäivitystä kohden, jottei sivu hidastu.
  let scheduled = false;
  function scheduleProcess() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      processAll();
    });
  }

  // Käsittele sivulla jo olevat julkaisut
  processAll();

  // Tarkkaile uusia julkaisuja ja sivun vaihtoja
  const observer = new MutationObserver(scheduleProcess);
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Selaimen Takaisin- ja Eteenpäin-painikkeet
  window.addEventListener('popstate', scheduleProcess);

})();
