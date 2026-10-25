// Placeholder signup: shows a confirmation only. Emails are NOT stored yet.
// Replace with a real email provider or backend endpoint before launch.
document.querySelectorAll('form[data-signup]').forEach(function (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    form.parentElement.classList.add('done');
  });
});
