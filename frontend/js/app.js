// Small dashboard enhancement; it does not change or write backend data.
(() => {
  document.querySelectorAll('.feature-card').forEach((card) => {
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        window.location.href = card.getAttribute('href');
      }
    });
  });
})();
