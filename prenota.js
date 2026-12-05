// Prenotazioni: il modulo compone il messaggio e apre WhatsApp. Niente viene salvato.
(function () {
  const NUMERO = '393701092494'; // da confermare: deve rispondere su WhatsApp
  const section = document.getElementById('prenota');
  const form = section.querySelector('.form');
  const preview = section.querySelector('[data-preview]');
  const done = section.querySelector('[data-done]');
  const { nome, persone, giorno, ora, note } = form.elements;

  section.querySelector('.book__plain').hidden = true;
  section.querySelector('.preview').hidden = false;
  form.hidden = false;

  const iso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  giorno.min = iso(new Date());

  function dayName(value) {
    if (!value) return '…';
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function message() {
    const lines = [
      'Salve, vorrei prenotare un tavolo a Casa Eleonora.',
      'Nome: ' + (nome.value.trim() || '…'),
      'Persone: ' + (persone.value || '…'),
      'Giorno: ' + dayName(giorno.value),
      'Ora: ' + (ora.value || '…'),
    ];
    if (note.value.trim()) lines.push('Note: ' + note.value.trim());
    return lines.join('\n');
  }

  // cosa non va in un campo (stringa vuota = va bene)
  function problem(field) {
    const n = Number(persone.value);
    if (field === nome && !nome.value.trim()) return 'Scrivete un nome per il tavolo.';
    if (field === persone && !(Number.isInteger(n) && n >= 1 && n <= 99)) return 'Scrivete quante persone siete, da 1 in su.';
    if (field === giorno) {
      if (!giorno.value) return 'Scegliete il giorno.';
      if (giorno.value < iso(new Date())) return 'Quel giorno è passato: sceglietene un altro.';
    }
    if (field === ora) {
      if (!ora.value) return 'Scegliete l’ora.';
      const now = new Date();
      if (giorno.value === iso(now) && ora.value <= now.toTimeString().slice(0, 5)) return 'Quell’ora è passata: sceglietene una più avanti.';
    }
    return '';
  }

  function mark(field) {
    const text = problem(field);
    field.setAttribute('aria-invalid', String(Boolean(text)));
    document.getElementById(field.id + '-errore').textContent = text;
    return !text;
  }

  function refresh(event) {
    preview.textContent = message();
    done.textContent = '';
    const field = event && event.target;
    if (field && field.getAttribute('aria-invalid') === 'true') mark(field);
  }

  form.addEventListener('input', refresh);
  form.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = (Number(persone.value) || 0) + Number(button.dataset.step);
      persone.value = Math.min(99, Math.max(1, next));
      persone.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const wrong = [nome, persone, giorno, ora].filter((field) => !mark(field));
    if (wrong.length) { wrong[0].focus(); return; }
    const url = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(message());
    window.open(url, '_blank', 'noopener');
    done.textContent = 'Ora premete Invia in WhatsApp. Non si è aperto? ';
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Apritelo da qui';
    done.append(link);
  });

  refresh();
})();
