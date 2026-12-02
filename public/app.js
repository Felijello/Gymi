const main = document.querySelector('[data-focus-heading]');
if (main && !location.hash) main.querySelector('h1')?.focus({ preventScroll: true });

for (const image of document.querySelectorAll('.route-image img')) {
  const showError = () => {
    image.hidden = true;
    image.parentElement.querySelector('.image-fallback').hidden = false;
  };
  image.addEventListener('error', showError, { once: true });
  if (image.complete && !image.naturalWidth) showError();
}

document.querySelector('[data-print]')?.addEventListener('click', () => window.print());

// Recheck live pages and session permissions after a browser history restore.
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
