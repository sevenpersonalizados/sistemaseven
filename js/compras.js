/**
 * SEVEN PERSONALIZADOS — MÓDULO ITENS PARA COMPRAR
 * Lista unificada de materiais avulsos e projetos/kits com sub-itens agrupados na mesma tela.
 * Sincronizado em tempo real com Supabase (public.itens_comprar).
 */

let compraSubItensTemp = [];

const ComprasModule = {
  filtroStatus: 'todos', // 'todos' | 'pendentes' | 'comprados'

  init() {
    this.render();
    window.addEventListener('seven_data_updated', (e) => {
      const t = e.detail?.table;
      if (!t || t === 'itens_comprar' || t === 'config') {
        this.render();
      }
    });
  },

  setFiltroStatus(status) {
    this.filtroStatus = status || 'todos';
    document.querySelectorAll('.compras-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-status') === this.filtroStatus);
    });
    this.render();
  },

  isItemConcluido(item) {
    const subs = Array.isArray(item.sub_itens) ? item.sub_itens : [];
    if (subs.length > 0) {
      return subs.every(s => !!s.comprado);
    }
    return !!item.comprado;
  },

  getValorTotalItem(item) {
    const subs = Array.isArray(item.sub_itens) ? item.sub_itens : [];
    if (subs.length > 0) {
      return subs.reduce((acc, s) => acc + ((Number(s.quantidade) || 1) * (Number(s.valor_estimado) || 0)), 0);
    }
    return (Number(item.quantidade) || 1) * (Number(item.valor_estimado) || 0);
  },

  getValorPendenteItem(item) {
    const subs = Array.isArray(item.sub_itens) ? item.sub_itens : [];
    if (subs.length > 0) {
      return subs
        .filter(s => !s.comprado)
        .reduce((acc, s) => acc + ((Number(s.quantidade) || 1) * (Number(s.valor_estimado) || 0)), 0);
    }
    return item.comprado ? 0 : ((Number(item.quantidade) || 1) * (Number(item.valor_estimado) || 0));
  },

  render() {
    const itens = StorageService.get('itens_comprar') || [];

    // KPIs globais
    let qtdPendentes = 0;
    let qtdComprados = 0;
    let valorPendente = 0;

    itens.forEach(it => {
      const subs = Array.isArray(it.sub_itens) ? it.sub_itens : [];
      if (subs.length > 0) {
        subs.forEach(s => {
          if (s.comprado) qtdComprados++;
          else qtdPendentes++;
        });
      } else {
        if (it.comprado) qtdComprados++;
        else qtdPendentes++;
      }
      valorPendente += this.getValorPendenteItem(it);
    });

    const elPend = document.getElementById('compras-kpi-pendentes');
    const elComp = document.getElementById('compras-kpi-comprados');
    const elVal = document.getElementById('compras-kpi-valor');
    const elChip = document.getElementById('compras-chip-pendentes');
    if (elPend) elPend.textContent = qtdPendentes;
    if (elComp) elComp.textContent = qtdComprados;
    if (elVal) elVal.textContent = App.formatMoney(valorPendente);
    if (elChip) elChip.textContent = qtdPendentes;

    if (typeof App !== 'undefined' && App.updateBadges) {
      App.updateBadges();
    }

    const container = document.getElementById('compras-cards-container');
    if (!container) return;

    const termo = (document.getElementById('compras-busca-input')?.value || '').toLowerCase().trim();

    let filtrados = itens.filter(it => {
      const concluido = this.isItemConcluido(it);
      if (this.filtroStatus === 'pendentes' && concluido) return false;
      if (this.filtroStatus === 'comprados' && !concluido) return false;

      if (termo) {
        const subs = Array.isArray(it.sub_itens) ? it.sub_itens : [];
        const matchPrincipal =
          (it.titulo || '').toLowerCase().includes(termo) ||
          (it.local_compra || '').toLowerCase().includes(termo) ||
          (it.observacao || '').toLowerCase().includes(termo);
        const matchSub = subs.some(s =>
          (s.nome || '').toLowerCase().includes(termo) ||
          (s.local_compra || '').toLowerCase().includes(termo) ||
          (s.observacao || '').toLowerCase().includes(termo)
        );
        return matchPrincipal || matchSub;
      }
      return true;
    });

    // Ordena: pendentes primeiro, depois por prioridade (Urgente > Alta > Normal), depois mais recentes
    const prioRank = { 'Urgente': 0, 'Alta': 1, 'Normal': 2 };
    filtrados.sort((a, b) => {
      const ca = this.isItemConcluido(a) ? 1 : 0;
      const cb = this.isItemConcluido(b) ? 1 : 0;
      if (ca !== cb) return ca - cb;
      const pa = prioRank[a.prioridade] ?? 2;
      const pb = prioRank[b.prioridade] ?? 2;
      if (pa !== pb) return pa - pb;
      return (b.created_at || '').localeCompare(a.created_at || '');
    });

    if (filtrados.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 48px 20px; color: var(--text-muted); background: rgba(255,255,255,0.02); border: 1px dashed var(--border); border-radius: 12px;">
          <div style="font-size: 2.2rem; margin-bottom: 10px;">🛒</div>
          <h4 style="color: var(--text-primary); margin-bottom: 6px;">${termo ? 'Nenhum item localizado para esta busca' : 'Lista de compras vazia'}</h4>
          <p style="font-size: 0.86rem; max-width: 480px; margin: 0 auto 16px auto;">
            Adicione um material avulso ou crie um projeto/kit com vários sub-itens agrupados para acompanhar tudo na mesma página.
          </p>
          <button type="button" class="btn btn-primary" onclick="ComprasModule.openNewModal()">
            <span>+</span> Novo Item para Comprar
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = filtrados.map(item => this.renderCardHtml(item)).join('');
  },

  renderCardHtml(item) {
    const subs = Array.isArray(item.sub_itens) ? item.sub_itens : [];
    const temSubs = subs.length > 0;
    const concluido = this.isItemConcluido(item);
    const totalGrupo = this.getValorTotalItem(item);
    const compradosCount = subs.filter(s => !!s.comprado).length;
    const pctProgresso = temSubs ? Math.round((compradosCount / subs.length) * 100) : (concluido ? 100 : 0);

    const prioStyles = {
      'Urgente': 'background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5);',
      'Alta': 'background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.5);',
      'Normal': 'background: rgba(56, 189, 248, 0.14); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35);'
    };
    const prioBadge = prioStyles[item.prioridade] || prioStyles['Normal'];

    const borderColor = concluido
      ? 'rgba(16, 185, 129, 0.45)'
      : (item.prioridade === 'Urgente' ? 'rgba(239, 68, 68, 0.5)' : (temSubs ? 'rgba(56, 189, 248, 0.4)' : 'var(--border)'));

    return `
      <div class="panel-box" style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between; border-color: ${borderColor}; ${concluido ? 'opacity: 0.78; background: rgba(16, 185, 129, 0.04);' : ''}">
        <div>
          <!-- Topo do Card -->
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 10px;">
            <div style="display: flex; align-items: flex-start; gap: 10px; flex: 1; min-width: 0;">
              ${!temSubs ? `
                <input type="checkbox" ${concluido ? 'checked' : ''}
                       onchange="ComprasModule.toggleItemComprado('${item.id}')"
                       title="Marcar como comprado"
                       style="width: 20px; height: 20px; margin-top: 2px; cursor: pointer; accent-color: #10b981; flex-shrink: 0;">
              ` : `
                <span style="width: 26px; height: 26px; border-radius: 7px; background: rgba(56, 189, 248, 0.16); border: 1px solid rgba(56, 189, 248, 0.4); display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; flex-shrink: 0;">
                  📦
                </span>
              `}
              <div style="flex: 1; min-width: 0;">
                <h4 style="font-family: var(--font-display); font-size: 1.08rem; font-weight: 800; color: ${concluido ? '#34d399' : '#ffffff'}; margin: 0; line-height: 1.25; ${concluido ? 'text-decoration: line-through;' : ''}">
                  ${App.escapeHtml(item.titulo || 'Item para Comprar')}
                </h4>
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 5px;">
                  <span class="status-badge" style="font-size: 0.68rem; padding: 2px 7px; ${prioBadge}">
                    ${item.prioridade === 'Urgente' ? '🔥 ' : ''}${App.escapeHtml(item.prioridade || 'Normal')}
                  </span>
                  ${temSubs ? `
                    <span style="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: ${concluido ? 'rgba(16, 185, 129, 0.2)' : 'rgba(168, 85, 247, 0.16)'}; color: ${concluido ? '#34d399' : '#c084fc'}; border: 1px solid ${concluido ? 'rgba(16, 185, 129, 0.45)' : 'rgba(168, 85, 247, 0.4)'};">
                      ${compradosCount}/${subs.length} sub-itens
                    </span>
                  ` : `
                    <span style="font-size: 0.74rem; font-weight: 700; color: #e2e8f0; background: rgba(255,255,255,0.06); padding: 2px 8px; border-radius: 6px;">
                      ${Number(item.quantidade) || 1} ${App.escapeHtml(item.unidade || 'un')}
                    </span>
                  `}
                  ${item.local_compra ? `
                    <span style="font-size: 0.72rem; color: #2dd4bf; background: rgba(20, 184, 166, 0.12); border: 1px solid rgba(20, 184, 166, 0.35); padding: 2px 8px; border-radius: 999px;">
                      🏪 ${App.escapeHtml(item.local_compra)}
                    </span>
                  ` : ''}
                </div>
              </div>
            </div>

            <div style="display: flex; gap: 4px; flex-shrink: 0;">
              <button type="button" class="btn btn-secondary btn-icon" onclick="ComprasModule.openEditModal('${item.id}')" title="Editar" style="padding: 5px 7px; font-size: 0.76rem;">✏️</button>
              <button type="button" class="btn btn-secondary btn-icon" onclick="ComprasModule.deleteItem('${item.id}')" title="Excluir" style="padding: 5px 7px; color: #f87171;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>

          ${item.observacao ? `
            <div style="font-size: 0.78rem; color: var(--text-secondary); margin-bottom: 10px; padding: 6px 10px; background: rgba(255,255,255,0.025); border-radius: 6px; border-left: 3px solid rgba(56, 189, 248, 0.45);">
              ${App.escapeHtml(item.observacao)}
            </div>
          ` : ''}

          <!-- Barra de Progresso + Checklist de Sub-itens Agrupados -->
          ${temSubs ? `
            <div style="margin-bottom: 10px;">
              <div style="height: 6px; background: rgba(255,255,255,0.08); border-radius: 999px; overflow: hidden; margin-bottom: 10px;">
                <div style="height: 100%; width: ${pctProgresso}%; background: ${concluido ? '#10b981' : 'linear-gradient(90deg, #00a8f3, #a855f7)'}; transition: width 0.25s ease;"></div>
              </div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                ${subs.map((sub, idx) => {
                  const subVal = (Number(sub.quantidade) || 1) * (Number(sub.valor_estimado) || 0);
                  return `
                    <label style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; background: ${sub.comprado ? 'rgba(16, 185, 129, 0.08)' : 'rgba(255, 255, 255, 0.03)'}; border: 1px solid ${sub.comprado ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.18)'}; border-radius: 8px; cursor: pointer; margin: 0;">
                      <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
                        <input type="checkbox" ${sub.comprado ? 'checked' : ''}
                               onchange="ComprasModule.toggleSubItemComprado('${item.id}', ${idx})"
                               style="width: 17px; height: 17px; cursor: pointer; accent-color: #10b981; flex-shrink: 0;">
                        <div style="flex: 1; min-width: 0;">
                          <div style="font-size: 0.82rem; font-weight: 600; color: ${sub.comprado ? '#34d399' : '#f1f5f9'}; ${sub.comprado ? 'text-decoration: line-through; opacity: 0.8;' : ''}">
                            <strong>${Number(sub.quantidade) || 1} ${App.escapeHtml(sub.unidade || 'un')}</strong> — ${App.escapeHtml(sub.nome || 'Sub-item')}
                          </div>
                          ${(sub.local_compra || sub.observacao) ? `
                            <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 1px;">
                              ${sub.local_compra ? `🏪 ${App.escapeHtml(sub.local_compra)}` : ''}${sub.local_compra && sub.observacao ? ' • ' : ''}${sub.observacao ? App.escapeHtml(sub.observacao) : ''}
                            </div>
                          ` : ''}
                        </div>
                      </div>
                      ${subVal > 0 ? `
                        <span style="font-size: 0.78rem; font-weight: 700; color: ${sub.comprado ? '#34d399' : '#38bdf8'}; white-space: nowrap;">
                          ${App.formatMoney(subVal)}
                        </span>
                      ` : ''}
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Rodapé do Card -->
        <div style="border-top: 1px solid var(--border); padding-top: 10px; margin-top: 8px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <div>
            ${totalGrupo > 0 ? `
              <div style="font-size: 0.68rem; color: var(--text-muted);">Valor Estimado${temSubs ? ' do Grupo' : ''}</div>
              <div style="font-size: 1rem; font-weight: 800; color: ${concluido ? '#34d399' : '#ffffff'};">${App.formatMoney(totalGrupo)}</div>
            ` : `
              <span style="font-size: 0.74rem; color: var(--text-muted);">${concluido ? '✅ Comprado' : '⏳ Aguardando compra'}</span>
            `}
          </div>

          <button type="button" class="btn btn-secondary btn-sm" onclick="ComprasModule.adicionarSubItemRapido('${item.id}')"
                  style="font-size: 0.74rem; padding: 5px 10px; border-color: rgba(56, 189, 248, 0.4); color: #38bdf8;">
            + Sub-item
          </button>
        </div>
      </div>
    `;
  },

  popularLocaisSelect(selectId, valorSelecionado = '') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const locais = StorageService.getLocaisCompra ? StorageService.getLocaisCompra() : [];
    const lista = [...locais];
    if (valorSelecionado && !lista.some(l => l.toLowerCase() === valorSelecionado.toLowerCase())) {
      lista.push(valorSelecionado);
    }
    sel.innerHTML = `<option value="">— Qualquer / Definir depois —</option>` +
      lista.map(l => `<option value="${App.escapeHtml(l)}" ${valorSelecionado && l.toLowerCase() === valorSelecionado.toLowerCase() ? 'selected' : ''}>${App.escapeHtml(l)}</option>`).join('');
  },

  openNewModal() {
    document.getElementById('compra-modal-title').textContent = 'Novo Item / Projeto para Comprar';
    document.getElementById('compra-form-id').value = '';
    document.getElementById('compra-form-titulo').value = '';
    document.getElementById('compra-form-prioridade').value = 'Normal';
    this.popularLocaisSelect('compra-form-local', '');
    document.getElementById('compra-form-qtd').value = '1';
    document.getElementById('compra-form-unidade').value = 'un';
    document.getElementById('compra-form-valor').value = '';
    document.getElementById('compra-form-obs').value = '';

    compraSubItensTemp = [];
    this.renderSubItensForm();
    App.openModal('modal-item-compra');
    setTimeout(() => document.getElementById('compra-form-titulo')?.focus(), 80);
  },

  openEditModal(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;

    document.getElementById('compra-modal-title').textContent = 'Editar Item / Projeto de Compra';
    document.getElementById('compra-form-id').value = item.id;
    document.getElementById('compra-form-titulo').value = item.titulo || '';
    document.getElementById('compra-form-prioridade').value = item.prioridade || 'Normal';
    this.popularLocaisSelect('compra-form-local', item.local_compra || '');
    document.getElementById('compra-form-qtd').value = Number(item.quantidade) || 1;
    document.getElementById('compra-form-unidade').value = item.unidade || 'un';
    document.getElementById('compra-form-valor').value = Number(item.valor_estimado) || '';
    document.getElementById('compra-form-obs').value = item.observacao || '';

    compraSubItensTemp = Array.isArray(item.sub_itens)
      ? item.sub_itens.map(s => ({
          nome: s.nome || '',
          quantidade: Number(s.quantidade) || 1,
          unidade: s.unidade || 'un',
          valor_estimado: Number(s.valor_estimado) || 0,
          local_compra: s.local_compra || '',
          observacao: s.observacao || '',
          comprado: !!s.comprado
        }))
      : [];

    this.renderSubItensForm();
    App.openModal('modal-item-compra');
  },

  addSubItemRow() {
    compraSubItensTemp.push({
      nome: '',
      quantidade: 1,
      unidade: 'un',
      valor_estimado: 0,
      local_compra: document.getElementById('compra-form-local')?.value || '',
      observacao: '',
      comprado: false
    });
    this.renderSubItensForm();
  },

  removeSubItemRow(idx) {
    compraSubItensTemp.splice(idx, 1);
    this.renderSubItensForm();
  },

  updateSubItemField(idx, field, val) {
    if (!compraSubItensTemp[idx]) return;
    if (field === 'quantidade' || field === 'valor_estimado') {
      compraSubItensTemp[idx][field] = parseFloat(val) || 0;
      this.atualizarResumoSubItensModal();
    } else if (field === 'comprado') {
      compraSubItensTemp[idx][field] = !!val;
    } else {
      compraSubItensTemp[idx][field] = val;
    }
  },

  atualizarResumoSubItensModal() {
    const el = document.getElementById('compra-subitens-total-badge');
    if (!el) return;
    const total = compraSubItensTemp.reduce((acc, s) => acc + ((Number(s.quantidade) || 1) * (Number(s.valor_estimado) || 0)), 0);
    el.textContent = App.formatMoney(total);
  },

  renderSubItensForm() {
    const container = document.getElementById('compra-subitens-container');
    const simpleRow = document.getElementById('compra-simple-fields-row');
    const totalBox = document.getElementById('compra-subitens-total-box');
    if (!container) return;

    const temSubs = compraSubItensTemp.length > 0;
    if (simpleRow) simpleRow.style.display = temSubs ? 'none' : '';
    if (totalBox) totalBox.style.display = temSubs ? 'flex' : 'none';

    if (!temSubs) {
      container.innerHTML = `
        <div style="font-size: 0.78rem; color: var(--text-muted); text-align: center; padding: 10px; border: 1px dashed rgba(148, 163, 184, 0.25); border-radius: 8px;">
          Item único. Clique em <strong>+ Adicionar Sub-item</strong> caso precise agrupar vários materiais para este mesmo projeto ou montagem.
        </div>
      `;
      return;
    }

    const locais = StorageService.getLocaisCompra ? StorageService.getLocaisCompra() : [];

    container.innerHTML = compraSubItensTemp.map((sub, idx) => `
      <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(56, 189, 248, 0.28); border-radius: 8px; padding: 10px; margin-bottom: 8px;">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px;">
          <span style="font-size: 0.72rem; font-weight: 700; color: #38bdf8;">Sub-item #${idx + 1}</span>
          <button type="button" onclick="ComprasModule.removeSubItemRow(${idx})"
                  style="background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.4); color: #f87171; border-radius: 6px; padding: 2px 8px; font-size: 0.72rem; cursor: pointer; font-weight: 600;">
            ✕ Remover
          </button>
        </div>
        <div class="form-row" style="margin-bottom: 8px;">
          <div class="form-group" style="margin-bottom: 0;">
            <label style="font-size: 0.74rem;">Material / Sub-item *</label>
            <input type="text" class="form-control" style="height: 36px; font-size: 0.84rem;"
                   value="${App.escapeHtml(sub.nome || '')}"
                   placeholder="Ex: Chapa MDF 3mm, Cola, Parafusos..."
                   oninput="ComprasModule.updateSubItemField(${idx}, 'nome', this.value)">
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label style="font-size: 0.74rem;">Local da Compra</label>
            <select class="form-control" style="height: 36px; font-size: 0.82rem;"
                    onchange="ComprasModule.updateSubItemField(${idx}, 'local_compra', this.value)">
              <option value="">— Mesmo do item / Definir —</option>
              ${locais.map(l => `<option value="${App.escapeHtml(l)}" ${sub.local_compra === l ? 'selected' : ''}>${App.escapeHtml(l)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-row" style="grid-template-columns: 1fr 1fr 1fr; margin-bottom: 0;">
          <div class="form-group" style="margin-bottom: 0;">
            <label style="font-size: 0.74rem;">Qtd</label>
            <input type="number" step="0.1" min="0.1" class="form-control" style="height: 34px; font-size: 0.82rem;"
                   value="${sub.quantidade || 1}"
                   oninput="ComprasModule.updateSubItemField(${idx}, 'quantidade', this.value)">
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label style="font-size: 0.74rem;">Unidade</label>
            <select class="form-control" style="height: 34px; font-size: 0.82rem;"
                    onchange="ComprasModule.updateSubItemField(${idx}, 'unidade', this.value)">
              ${['un', 'rolo', 'kg', 'g', 'm', 'cx', 'kit', 'pct', 'fl'].map(u => `<option value="${u}" ${(sub.unidade || 'un') === u ? 'selected' : ''}>${u}</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label style="font-size: 0.74rem;">Valor Unit. (R$)</label>
            <input type="number" step="0.01" min="0" class="form-control" style="height: 34px; font-size: 0.82rem;"
                   value="${sub.valor_estimado || ''}" placeholder="0,00"
                   oninput="ComprasModule.updateSubItemField(${idx}, 'valor_estimado', this.value)">
          </div>
        </div>
      </div>
    `).join('');

    this.atualizarResumoSubItensModal();
  },

  save() {
    const id = document.getElementById('compra-form-id').value;
    const titulo = document.getElementById('compra-form-titulo').value.trim();
    const prioridade = document.getElementById('compra-form-prioridade').value || 'Normal';
    const localCompra = document.getElementById('compra-form-local').value || '';
    const qtd = parseFloat(document.getElementById('compra-form-qtd').value) || 1;
    const unidade = document.getElementById('compra-form-unidade').value || 'un';
    const valorEst = parseFloat(document.getElementById('compra-form-valor').value) || 0;
    const obs = document.getElementById('compra-form-obs').value.trim();

    if (!titulo) {
      App.toast('Informe o nome do item ou do projeto para comprar.', 'error');
      document.getElementById('compra-form-titulo')?.focus();
      return;
    }

    const subItensLimpos = compraSubItensTemp
      .filter(s => (s.nome || '').trim())
      .map(s => ({
        nome: s.nome.trim(),
        quantidade: Number(s.quantidade) || 1,
        unidade: s.unidade || 'un',
        valor_estimado: Number(s.valor_estimado) || 0,
        local_compra: s.local_compra || '',
        observacao: (s.observacao || '').trim(),
        comprado: !!s.comprado
      }));

    const existente = id ? (StorageService.get('itens_comprar') || []).find(i => i.id === id) : null;
    const compradoStatus = subItensLimpos.length > 0
      ? subItensLimpos.every(s => s.comprado)
      : (existente ? !!existente.comprado : false);

    const payload = {
      titulo,
      local_compra: localCompra,
      prioridade,
      quantidade: qtd,
      unidade,
      valor_estimado: valorEst,
      observacao: obs,
      comprado: compradoStatus,
      sub_itens: subItensLimpos,
      responsavel: StorageService.getActiveProprietario()
    };

    if (id) {
      StorageService.update('itens_comprar', id, payload);
      App.toast('Item de compra atualizado!', 'success');
    } else {
      StorageService.insert('itens_comprar', payload);
      App.toast('Adicionado à lista de Itens para Comprar! 🛒', 'success');
    }

    App.closeModal('modal-item-compra');
    this.render();
  },

  toggleItemComprado(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;
    const novoEstado = !item.comprado;
    StorageService.update('itens_comprar', id, { comprado: novoEstado });
    this.render();
  },

  toggleSubItemComprado(id, subIdx) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item || !Array.isArray(item.sub_itens) || !item.sub_itens[subIdx]) return;
    const subs = item.sub_itens.map((s, i) => i === subIdx ? { ...s, comprado: !s.comprado } : s);
    const todosComprados = subs.every(s => !!s.comprado);
    StorageService.update('itens_comprar', id, {
      sub_itens: subs,
      comprado: todosComprados
    });
    this.render();
  },

  adicionarSubItemRapido(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;
    const nome = prompt(`Adicionar sub-item em "${item.titulo}":\nDigite o nome do material:`);
    if (!nome || !nome.trim()) return;
    const qtdRaw = prompt('Quantidade (opcional, padrão 1):', '1');
    const qtd = Math.max(0.1, parseFloat(qtdRaw) || 1);
    const subs = Array.isArray(item.sub_itens) ? [...item.sub_itens] : [];
    subs.push({
      nome: nome.trim(),
      quantidade: qtd,
      unidade: 'un',
      valor_estimado: 0,
      local_compra: item.local_compra || '',
      observacao: '',
      comprado: false
    });
    StorageService.update('itens_comprar', id, {
      sub_itens: subs,
      comprado: false
    });
    App.toast(`Sub-item "${nome.trim()}" adicionado!`, 'success');
    this.render();
  },

  deleteItem(id) {
    const item = (StorageService.get('itens_comprar') || []).find(i => i.id === id);
    if (!item) return;
    if (confirm(`Remover "${item.titulo}" da lista de compras?`)) {
      StorageService.delete('itens_comprar', id);
      App.toast('Item removido da lista.', 'info');
      this.render();
    }
  },

  limparComprados() {
    const itens = StorageService.get('itens_comprar') || [];
    const concluidos = itens.filter(it => this.isItemConcluido(it));
    if (concluidos.length === 0) {
      App.toast('Não há itens concluídos/comprados para limpar.', 'info');
      return;
    }
    if (confirm(`Deseja remover os ${concluidos.length} item(ns) já marcados como comprados?`)) {
      concluidos.forEach(it => StorageService.delete('itens_comprar', it.id));
      App.toast(`${concluidos.length} item(ns) comprados removidos da lista.`, 'success');
      this.render();
    }
  }
};
