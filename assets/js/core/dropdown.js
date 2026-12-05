export function createDropdown(container, { options = [], value, onChange, onDelete }) {
    let currentValue = value;

    const normalize = (opt) =>
        typeof opt === "object"
            ? { deletable: false, ...opt }
            : { label: String(opt), value: opt, deletable: false };

    let items = options.map(normalize);

    container.classList.add("custom-select");
    container.innerHTML = `
    <button type="button" class="cs-trigger" aria-haspopup="listbox" aria-expanded="false">
      <span class="cs-label"></span>
      <svg class="cs-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    </button>
    <ul class="cs-menu" role="listbox" hidden></ul>
  `;

    const trigger = container.querySelector(".cs-trigger");
    const labelEl = container.querySelector(".cs-label");
    const menu = container.querySelector(".cs-menu");

    function renderOptions() {
        const activeItem = items.find((i) => i.value === currentValue) || items[0];
        if (activeItem) {
            currentValue = activeItem.value;
            labelEl.textContent = activeItem.label;
        }

        menu.innerHTML = items
            .map(
                (item) => `
        <li class="cs-option ${item.value === currentValue ? "is-selected" : ""}"
            role="option"
            aria-selected="${item.value === currentValue}"
            data-value="${item.value}">
          <span class="cs-option-text">${item.label}</span>
          <span class="cs-option-actions">
            ${item.value === currentValue ? '<span class="cs-dot"></span>' : ""}
            ${item.deletable
                        ? `<button type="button" class="cs-delete-btn" data-delete="${item.value}" title="Delete preset" aria-label="Delete ${item.label}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 6h18"/>
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                    </svg>
                  </button>`
                        : ""
                    }
          </span>
        </li>`
            )
            .join("");
    }

    trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const isHidden = menu.hidden;
        document.querySelectorAll(".cs-menu, .cp-popover").forEach((el) => (el.hidden = true));
        menu.hidden = !isHidden;
        trigger.setAttribute("aria-expanded", String(!menu.hidden));
    });

    menu.addEventListener("click", (e) => {
        e.stopPropagation();

        // Handle delete button click without selecting the preset
        const deleteBtn = e.target.closest(".cs-delete-btn");
        if (deleteBtn) {
            const targetVal = deleteBtn.dataset.delete;
            if (typeof onDelete === "function") {
                onDelete(targetVal);
            }
            return;
        }

        const optionEl = e.target.closest(".cs-option");
        if (!optionEl) return;

        const selectedVal = optionEl.dataset.value;
        currentValue = selectedVal;
        renderOptions();
        menu.hidden = true;
        trigger.setAttribute("aria-expanded", "false");

        if (typeof onChange === "function") {
            onChange(selectedVal);
        }
    });

    document.addEventListener("click", (e) => {
        if (!container.contains(e.target)) {
            menu.hidden = true;
            trigger.setAttribute("aria-expanded", "false");
        }
    });

    renderOptions();

    return {
        getValue: () => currentValue,
        setValue: (val) => {
            currentValue = val;
            renderOptions();
        },
        setOptions: (newOptions, newValue) => {
            items = newOptions.map(normalize);
            if (newValue !== undefined) currentValue = newValue;
            renderOptions();
        },
    };
}
