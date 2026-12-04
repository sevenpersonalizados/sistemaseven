/**
 * SEVEN PERSONALIZADOS — MÓDULO ITENS PARA COMPRAR (MINIMALISTA)
 * Lista simples de itens com suporte a sub-itens agrupados na mesma tela.
 * Sincronizado em tempo real com Supabase (public.itens_comprar).
 */

let compraSubItensTemp = [];

const ComprasModule = {
  init() {
    this.render();
    window.addEventListener('seven_data_updated', (e) => {
      const t = e.detail?.table;
      if (!t || t === 'itens_comprar') {
        this.render();
      }
    });
  },

  isItemConcluido(item) {
    const subs = Array.isArray(item.sub_itens) ? item.sub_itens : [];
    if (subs.length > 0) return subs.every(s => !!s.comprado);
    return !!item.comprado;
  },

  render() {
    const itens = StorageService.get('itens_comprar') || [];

    let qtdPendentes = 0;
    itens.forEach(it => {
      const subs = Array.isArray(it.sub_itens) ? it.sub_itens : [];
      if (subs.length > 0) {
        qtdPendentes += subs.filter(s => !s.comprado).length;
      } else if (!it.comprado) {
        qtdPendentes++;
      }
    });

    const elChip = document.getElementById('compras-chip-pendentes');
    if (elChip) elChip.textContent = qtdPendentes;

    if (typeof App !== 'undefined' && App.updateBadges) {
      App.updateBadges();
    }

    const container = document.getElementById('compras-cards-container');
    if (!container) return;

    if (itens.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 32px 16px; color: var(--text-muted); font-size: 0.88rem;">
          Nenhum item na lista ainda. Digite acima para adicionar rapidamente ou clique em <strong>+ Com Sub-itens</strong>.
        </div>
      `;
      return;
    }

    // Pendentes primeiro, comprados no final
    const ordenados = [...itens].sort((a, b) => {
      const ca = this.isItemConcluido(a) ? 1 : 0;
      const cb = this.isItemConcluido(b) ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return (b.created_at || '').localeCompare(a.created_at || '');
    });

    container.innerHTML = ordenados.map(item => this.renderRowHtml(item)).join('');
  },

  renderRowHtml(item) {
    const subs = Array.isArray(item.sub_itens) ? item.sub_itens : [];
    const temSubs = subs.length > 0;
    const concluido = this.isItemConcluido(item);
    const compradosCount = subs.filter(s => !!s.comprado).length;

    return `
      <div style="background: ${concluido ? 'rgba(16, 185, 129, 0.05)' : 'rgba(255, 255, 255, 0.025)'}; border: 1px solid ${concluido ? 'rgba(16, 185, 129, 0.35)' : 'var(--border)'}; border-radius: 10px; padding: 10px 14px; ${concluido ? 'opacity: 0.72;' : ''}">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px;">
          <div style="display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0;">
            ${!temSubs ? `
              <input type="checkbox" ${concluido ? 'checked' : ''}
                     onchange="ComprasModule.toggleItemComprado('${item.id}')"
                     style="width: 18px; height: 18px; cursor: pointer; accent-color: #10b981; flex-shrink: 0;">
            ` : `
              <span style="font-size: 0.9rem; flex-shrink: 0;">📦</span>
            `}
            <span style="font-size: 0.94rem; font-weight: 700; color: ${concluido ? '#34d399' : '#ffffff'}; ${concluido ? 'text-decoration: line-through;' : ''} word-break: break-word;">
              ${App.escapeHtml(item.titulo || 'Item')}
            </span>
            ${temSubs ? `
              <span style="font-size: 0.7rem; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: rgba(56, 189, 248, 0.14); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); white-space: nowrap;">
                ${compradosCount}/${subs.length}
              </span>
            ` : ''}
          </div>

          <div style="display: flex; align-items: center; gap: 4px; flex-shrink: 0;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="ComprasModule.adicionarSubItemRapido('${item.id}')"
                    title="Adicionar sub-item agrupado" style="padding: 3px 8px; font-size: 0.72rem; color: #38bdf8;">
              + Sub-item
            </button>
            <button type="button" class="btn btn-secondary btn-icon" onclick="ComprasModule.openEditModal('${item.id}')" title="Editar" style="padding: 4px 6px; font-size: 0.74rem;">✏️</button>
            <button type="button" class="btn btn-secondary btn-icon" onclick="ComprasModule.deleteItem('${item.id}')" title="Excluir" style="padding: 4px 6px; color: #f87171;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>

        ${temSubs ? `
          <div style="margin-top: 8px; padding-left: 24px; display: flex; flex-direction: column; gap: 5px; border-left: 2px solid rgba(56, 189, 248, 0.3); margin-left: 8px;">
            ${subs.map((sub, idx) => `
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer; margin: 0; padding: 3px 6px; border-radius: 6px; background: ${sub.comprado ? 'rgba(16, 185, 129, 0.08)' : 'transparent'};">
                <input type="checkbox" ${sub.comprado ? 'checked' : ''}
                       onchange="ComprasModule.toggleSubItemComprado('${item.id}', ${idx})"
                       style="width: 16px; height: 16px; cursor: pointer; accent-color: #10b981; flex-shrink: 0;">
                <span style="font-size: 0.84rem; color: ${sub.comprado ? '#34d399' : '#e2e8f0'}; ${sub.comprado ? 'text-decoration: line-through; opacity: 0.8;' : ''}">
                  ${App.escapeHtml(sub.nome || 'Sub-item')}
                </span>
              </label>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  },

  adicionarItemRapido() {
    const input = document.getElementById('compras-quick-input');
    const titulo = (input?.value || '').trim();
    if (!titulo) {
      input?.focus();
      return;
    }

    StorageService.insert('itens_comprar', {
      titulo,
      comprado: false,
      sub_itens: [],
      responsavel: StorageService.getActiveProprietario()
    });

    input.value = '';
    input.focus();
    this.render();
  },

  openNewModal() {
    document.getElementById('compra-modal-title').textContent = 'Novo Item para Comprar';
    document.getElementById('compra-form-id').value = '';
    document.getElementById('compra-form-titulo').value = '';
    compraSubItensTemp = [{ nome: '', comprado: false }];
    this.renderSubItensForm();
    App.openModal('modal-item-compra');
    setTimeout(() => document.getElementById('compra-form-titulo')?.focus(), 80);
  },

  openEditModal(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;

    document.getElementById('compra-modal-title').textContent = 'Editar Item';
    document.getElementById('compra-form-id').value = item.id;
    document.getElementById('compra-form-titulo').value = item.titulo || '';
    compraSubItensTemp = Array.isArray(item.sub_itens)
      ? item.sub_itens.map(s => ({ nome: s.nome || '', comprado: !!s.comprado }))
      : [];
    this.renderSubItensForm();
    App.openModal('modal-item-compra');
  },

  addSubItemRow() {
    compraSubItensTemp.push({ nome: '', comprado: false });
    this.renderSubItensForm();
  },

  removeSubItemRow(idx) {
    compraSubItensTemp.splice(idx, 1);
    this.renderSubItensForm();
  },

  updateSubItemField(idx, val) {
    if (!compraSubItensTemp[idx]) return;
    compraSubItensTemp[idx].nome = val;
  },

  renderSubItensForm() {
    const container = document.getElementById('compra-subitens-container');
    if (!container) return;

    if (compraSubItensTemp.length === 0) {
      container.innerHTML = `<div style="font-size: 0.78rem; color: var(--text-muted); padding: 6px 0;">Nenhum sub-item. Clique em <strong>+ Sub-item</strong> se precisar agrupar materiais.</div>`;
      return;
    }

    container.innerHTML = compraSubItensTemp.map((sub, idx) => `
      <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
        <input type="text" class="form-control" style="height: 36px; font-size: 0.86rem; flex: 1;"
               value="${App.escapeHtml(sub.nome || '')}"
               placeholder="Nome do sub-item #${idx + 1}..."
               oninput="ComprasModule.updateSubItemField(${idx}, this.value)">
        <button type="button" onclick="ComprasModule.removeSubItemRow(${idx})"
                style="background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171; border-radius: 6px; width: 34px; height: 36px; cursor: pointer; font-weight: 700; flex-shrink: 0;">
          ✕
        </button>
      </div>
    `).join('');
  },

  save() {
    const id = document.getElementById('compra-form-id').value;
    const titulo = document.getElementById('compra-form-titulo').value.trim();

    if (!titulo) {
      App.toast('Informe o nome do item.', 'error');
      document.getElementById('compra-form-titulo')?.focus();
      return;
    }

    const subItensLimpos = compraSubItensTemp
      .filter(s => (s.nome || '').trim())
      .map(s => ({ nome: s.nome.trim(), comprado: !!s.comprado }));

    const existente = id ? (StorageService.get('itens_comprar') || []).find(i => i.id === id) : null;
    const compradoStatus = subItensLimpos.length > 0
      ? subItensLimpos.every(s => s.comprado)
      : (existente ? !!existente.comprado : false);

    const payload = {
      titulo,
      comprado: compradoStatus,
      sub_itens: subItensLimpos,
      responsavel: StorageService.getActiveProprietario()
    };

    if (id) {
      StorageService.update('itens_comprar', id, payload);
      App.toast('Item atualizado!', 'success');
    } else {
      StorageService.insert('itens_comprar', payload);
      App.toast('Item adicionado à lista!', 'success');
    }

    App.closeModal('modal-item-compra');
    this.render();
  },

  toggleItemComprado(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;
    StorageService.update('itens_comprar', id, { comprado: !item.comprado });
    this.render();
  },

  toggleSubItemComprado(id, subIdx) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item || !Array.isArray(item.sub_itens) || !item.sub_itens[subIdx]) return;
    const subs = item.sub_itens.map((s, i) => i === subIdx ? { ...s, comprado: !s.comprado } : s);
    StorageService.update('itens_comprar', id, {
      sub_itens: subs,
      comprado: subs.every(s => !!s.comprado)
    });
    this.render();
  },

  adicionarSubItemRapido(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;
    const nome = prompt(`Adicionar sub-item em "${item.titulo}":`);
    if (!nome || !nome.trim()) return;
    const subs = Array.isArray(item.sub_itens) ? [...item.sub_itens] : [];
    subs.push({ nome: nome.trim(), comprado: false });
    StorageService.update('itens_comprar', id, {
      sub_itens: subs,
      comprado: false
    });
    this.render();
  },

  deleteItem(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;
    if (confirm(`Remover "${item.titulo}" da lista?`)) {
      StorageService.delete('itens_comprar', id);
      this.render();
    }
  },

  limparComprados() {
    const itens = StorageService.get('itens_comprar') || [];
    const concluidos = itens.filter(it => this.isItemConcluido(it));
    if (concluidos.length === 0) {
      App.toast('Nenhum item comprado para limpar.', 'info');
      return;
    }
    if (confirm(`Remover os ${concluidos.length} item(ns) já marcados como comprados?`)) {
      concluidos.forEach(it => StorageService.delete('itens_comprar', it.id));
      this.render();
    }
  }
};
