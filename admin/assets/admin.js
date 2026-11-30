/* Admin UI behaviour: confirmations, toasts, copy, media picker, nav. */
(() => {
    'use strict';

    const toast = document.getElementById('toast');
    let toastTimer;

    function showToast(message) {
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
    }

    /* ---------- delete / status confirmations ---------- */
    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        const message = form.dataset.confirm;
        if (message && !window.confirm(message)) {
            event.preventDefault();
        }
    });

    /* ---------- copy buttons ---------- */
    document.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-copy-text]');
        if (!btn) return;
        const text = btn.getAttribute('data-copy-text') || '';
        try {
            await navigator.clipboard.writeText(text);
            showToast('Copied: ' + text);
        } catch {
            showToast('Copy failed — select the URL manually.');
        }
    });

    /* ---------- media picker ---------- */
    let picker = null;

    function closePicker() {
        if (!picker) return;
        picker.remove();
        picker = null;
    }

    async function openPicker(targetId) {
        const target = document.getElementById(targetId);
        if (!target) return;
        closePicker();

        picker = document.createElement('div');
        picker.style.cssText = 'position:fixed;inset:0;z-index:200;display:grid;place-items:center;background:rgba(0,0,0,.72);padding:24px';
        picker.innerHTML = `
            <div style="width:100%;max-width:820px;max-height:82vh;overflow:auto;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:#0a0e11;padding:20px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px">
                    <strong style="font-size:.95rem">Choose an image</strong>
                    <button type="button" class="btn btn-sm" data-picker-close>Close</button>
                </div>
                <p style="margin:0 0 14px;font-size:.76rem;color:#8aa8bd">Upload new images in the <a href="/admin/media" style="color:#00ffc8">Media Library</a>.</p>
                <div data-picker-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px">Loading…</div>
            </div>`;
        document.body.appendChild(picker);

        picker.addEventListener('click', (ev) => {
            if (ev.target === picker || ev.target.closest('[data-picker-close]')) closePicker();
        });

        try {
            const response = await fetch('/api/admin/media?kind=image', { headers: { accept: 'application/json' }, credentials: 'same-origin' });
            const data = await response.json();
            const grid = picker.querySelector('[data-picker-grid]');
            if (!data.items?.length) {
                grid.innerHTML = '<p style="color:#8aa8bd;font-size:.8rem">No images uploaded yet.</p>';
                return;
            }
            grid.innerHTML = '';
            for (const item of data.items) {
                const button = document.createElement('button');
                button.type = 'button';
                button.style.cssText = 'padding:0;border:1px solid rgba(255,255,255,.12);border-radius:6px;background:#070b0d;cursor:pointer;overflow:hidden;text-align:left';
                button.innerHTML = `<img src="${item.url}" alt="" style="width:100%;height:96px;object-fit:cover;display:block">
                    <span style="display:block;padding:6px 8px;font-size:.66rem;color:#8aa8bd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${item.original_name}</span>`;
                button.addEventListener('click', () => {
                    target.value = '/uploads/' + item.path;
                    target.dispatchEvent(new Event('input', { bubbles: true }));
                    closePicker();
                    showToast('Image selected');
                });
                grid.appendChild(button);
            }
        } catch {
            if (picker) picker.querySelector('[data-picker-grid]').textContent = 'Could not load media.';
        }
    }

    document.addEventListener('click', (event) => {
        const pick = event.target.closest('[data-media-pick]');
        if (pick) {
            event.preventDefault();
            openPicker(pick.getAttribute('data-media-pick'));
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closePicker();
            document.body.classList.remove('nav-open');
        }
    });

    /* ---------- mobile sidebar ---------- */
    function setNav(open) {
        document.body.classList.toggle('nav-open', open);
        document.querySelectorAll('[data-nav-open]').forEach((btn) => btn.setAttribute('aria-expanded', String(open)));
    }

    document.addEventListener('click', (event) => {
        if (event.target.closest('[data-nav-open]')) {
            event.preventDefault();
            setNav(!document.body.classList.contains('nav-open'));
        }
        if (event.target.closest('[data-nav-close]')) setNav(false);
    });

    /* ---------- image field preview ---------- */
    document.querySelectorAll('[data-media-target]').forEach((input) => {
        input.addEventListener('change', () => {
            const hint = input.parentElement?.querySelector('.field-hint');
            if (hint && input.value) hint.firstChild.textContent = `Selected: ${input.value} — `;
        });
    });
})();
