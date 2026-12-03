/**
 * SEVEN PERSONALIZADOS — MÓDULO DE ORÇAMENTOS & PROPOSTAS COMERCIAIS
 * Criação, edição e gestão de orçamentos com itens.
 * - Os orçamentos permanecem nesta aba aguardando aprovação.
 * - Ao serem aprovados, eles SAEM da aba de Orçamentos e são movidos para Encomendas na subaba "Fila de Espera".
 */

let propostaItensTemp = [];
let propostaFotoTemp = { dataUrl: '', nome: '' };

const PropostasModule = {
  init() {
    this.renderList();
    window.addEventListener('seven_data_updated', (e) => {
      const table = e.detail?.table;
      if (!table || table === 'propostas') {
        this.renderList();
      }
      if (!table || table === 'calc_3d_historico') {
        const modal = document.getElementById('modal-proposta');
        if (modal && modal.classList.contains('active')) {
          this.renderItensTable();
        }
      }
    });
  },

  isNaoAprovado(p) {
    const st = (p?.status || '').toLowerCase();
    return st.includes('não aprovad') || st.includes('nao aprovad') || st.includes('recusad');
  },

  renderList() {
    const propostas = StorageService.get('propostas') || [];

    // Considera apenas orçamentos em aberto (exclui aprovados e não aprovados)
    const pendentes = propostas.filter(p => !this.isNaoAprovado(p) && (!p.status || !p.status.toLowerCase().includes('aprovad')));

    // Atualiza também a página de Orçamentos Não Aprovados
    this.renderNaoAprovados();

    // Atualiza contadores
    const pendQtdEl = document.getElementById('propostas-pendentes-qtd');
    if (pendQtdEl) pendQtdEl.textContent = pendentes.length;

    const totalBadge = document.getElementById('propostas-total-badge');
    if (totalBadge) totalBadge.textContent = pendentes.length;

    if (typeof App !== 'undefined' && App.updateBadges) {
      App.updateBadges();
    }

    const container = document.getElementById('propostas-cards-container');
    if (!container) return;

    if (pendentes.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 48px 20px; color: var(--text-muted);">
          <div style="font-size: 2.2rem; margin-bottom: 12px;">📑</div>
          <h4 style="color: var(--text-primary); margin-bottom: 6px;">Nenhum orçamento em aberto</h4>
          <p style="font-size: 0.88rem; max-width: 480px; margin: 0 auto 16px auto;">
            Todos os orçamentos foram aprovados e movidos para a <strong>Fila de Espera</strong> em Encomendas, ou nenhum foi criado ainda.
          </p>
          <button class="btn btn-primary" onclick="PropostasModule.openNewModal()">
            <span>+</span> Novo Orçamento
          </button>
        </div>
      `;
      return;
    }

    // Filtro por termo de busca
    const termoBusca = (document.getElementById('prop-filtro-busca')?.value || '').toLowerCase().trim();

    let filtradas = [...pendentes];
    if (termoBusca) {
      filtradas = filtradas.filter(p =>
        (p.cliente || '').toLowerCase().includes(termoBusca) ||
        (p.titulo || '').toLowerCase().includes(termoBusca) ||
        (p.telefone || '').includes(termoBusca)
      );
    }

    if (filtradas.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px 20px; color: var(--text-muted);">
          <div style="font-size: 1.8rem; margin-bottom: 8px;">🔍</div>
          <div style="font-size: 0.95rem;">Nenhum orçamento em aberto localizado para esta busca.</div>
        </div>
      `;
      return;
    }

    // Ordena do mais recente para o mais antigo
    filtradas.sort((a, b) => ((b.criada_em || '') > (a.criada_em || '') ? 1 : -1));

    container.innerHTML = filtradas.map(p => {
      const itensList = (p.itens && p.itens.length > 0) ? p.itens : [];
      const multiItens = itensList.length > 1;
      const hasItemPhotos = itensList.some(i => i.foto_anexo);
      const coresList = [...new Set(itensList.filter(i => i.cor).map(i => i.cor))];

      const itensHtml = itensList.length > 0
        ? itensList.map((i, idx) => {
            const corStr = i.cor ? ` <span style="color: #38bdf8;">[${App.escapeHtml(i.cor)}]</span>` : '';
            const thumbHtml = i.foto_anexo
              ? `
                <div onclick="event.stopPropagation(); App.openOrderItemPhoto('propostas', '${p.id}', ${idx})" title="Foto de ${App.escapeHtml(i.produto_nome || 'Item')} — Clique para ampliar e baixar"
                     style="flex-shrink: 0; position: relative; cursor: pointer;">
                  <img src="${i.foto_anexo}" alt="Anexo Item ${idx + 1}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 7px; border: 1.5px solid rgba(56, 189, 248, 0.6); box-shadow: 0 2px 8px rgba(0,0,0,0.35); display: block;">
                  <span style="position: absolute; right: 2px; bottom: 2px; background: rgba(15, 23, 42, 0.88); border: 1px solid rgba(56,189,248,0.65); border-radius: 999px; font-size: 0.54rem; line-height: 1; padding: 2px 3px;">🔍</span>
                </div>
              `
              : '';
            const descParts = [];
            if (i.personalizacao && i.personalizacao.trim()) {
              descParts.push(`<div style="font-size: 0.77rem; color: #e2e8f0; margin-top: 3px; white-space: pre-line; line-height: 1.4;">${App.escapeHtml(i.personalizacao.trim())}</div>`);
            }
            if (i.observacao && i.observacao.trim()) {
              descParts.push(`<div style="font-size: 0.73rem; color: #fbbf24; margin-top: 2px;">Obs: ${App.escapeHtml(i.observacao.trim())}</div>`);
            }

            if (multiItens) {
              return `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 8px; padding: 9px 11px;">
                  <div style="flex: 1; min-width: 0;">
                    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                      <span style="font-size: 0.64rem; font-weight: 800; color: #38bdf8; background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 999px; padding: 1px 6px;">#${idx + 1}</span>
                      <span><strong>${i.quantidade}x</strong> ${App.escapeHtml(i.produto_nome || 'Item')}${corStr}</span>
                    </div>
                    ${descParts.join('')}
                  </div>
                  ${thumbHtml}
                </div>
              `;
            }

            return `
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                <div style="flex: 1; min-width: 0;">
                  <div>• <strong>${i.quantidade}x</strong> ${App.escapeHtml(i.produto_nome || 'Item')}${corStr}</div>
                  ${descParts.join('')}
                </div>
                ${thumbHtml}
              </div>
            `;
          }).join('')
        : `<div style="color: var(--text-muted);">${App.escapeHtml(p.escopo || 'Itens personalizados')}</div>`;

      return `
        <div class="panel-box" style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between; border-color: rgba(245, 158, 11, 0.45); box-shadow: 0 4px 18px rgba(245, 158, 11, 0.08);">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 8px; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <span class="status-badge" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.5);">
                  ⏳ Aguardando Aprovação
                </span>
                ${p.categoria ? `
                  <span class="badge-cor-tag" style="background: rgba(0, 168, 243, 0.16); color: #38bdf8; border: 1px solid rgba(0, 168, 243, 0.45); font-size: 0.72rem; padding: 2px 8px; border-radius: 999px;">
                    🏷️ ${App.escapeHtml(p.categoria)}
                  </span>
                ` : ''}
              </div>
              <span style="font-size: 0.75rem; color: var(--text-muted);">${App.formatDate(p.criada_em)}</span>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
              <div style="flex: 1; min-width: 0;">
                <h4 style="font-family: var(--font-display); font-size: 1.1rem; color: var(--text-primary); margin: 6px 0 4px 0;">
                  ${App.escapeHtml(p.titulo || 'Orçamento Comercial')}
                </h4>
                <div style="font-size: 0.86rem; color: var(--accent); margin-bottom: 8px; font-weight: 600;">
                  👤 Cliente: ${App.escapeHtml(p.cliente)} ${p.telefone ? `<span style="color: var(--text-muted); font-size: 0.78rem;">(${App.escapeHtml(p.telefone)})</span>` : ''}
                </div>
              </div>
              ${(p.foto_anexo && !hasItemPhotos) ? `
                <div onclick="event.stopPropagation(); App.openOrderPhoto('propostas', '${p.id}')" title="Clique para ver a foto em tela cheia e baixar"
                     style="flex-shrink: 0; position: relative; cursor: pointer; margin-top: 4px;">
                  <img src="${p.foto_anexo}" alt="Anexo" style="width: 48px; height: 48px; object-fit: cover; border-radius: 8px; border: 1.5px solid rgba(56, 189, 248, 0.55); box-shadow: 0 2px 8px rgba(0,0,0,0.35); display: block;">
                  <span style="position: absolute; right: -4px; bottom: -4px; background: #0f172a; border: 1px solid rgba(56,189,248,0.6); border-radius: 999px; font-size: 0.62rem; padding: 1px 4px;">🔍</span>
                </div>
              ` : ''}
            </div>

            <div style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.45; margin-bottom: 14px; background: rgba(255,255,255,0.02); padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border);">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 6px; flex-wrap: wrap;">
                <span style="font-size: 0.70rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Itens Orçados:</span>
                ${coresList.length > 0 ? `
                  <span class="badge-cor-tag" style="font-size: 0.70rem; padding: 1px 7px;" title="Cores: ${coresList.join(', ')}">
                    🎨 ${App.escapeHtml(coresList.join(', '))}
                  </span>
                ` : ''}
              </div>
              <div style="display: flex; flex-direction: column; gap: 8px; overflow: visible;">
                ${itensHtml}
              </div>
            </div>
          </div>

          <div style="border-top: 1px solid var(--border); padding-top: 14px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
            <div>
              <div style="font-size: 0.70rem; color: var(--text-muted);">Investimento Total</div>
              <div style="font-size: 1.18rem; font-weight: 700; color: var(--text-primary);">${App.formatMoney(p.investimento)}</div>
            </div>

            <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
              <button class="btn" onclick="PropostasModule.enviarWhatsApp('${p.id}')" title="Encaminhar orçamento via WhatsApp para o cliente" style="padding: 6px 12px; font-size: 0.78rem; background: #25d366; border-color: #25d366; color: #ffffff; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; box-shadow: 0 2px 8px rgba(37, 211, 102, 0.25);">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                WhatsApp
              </button>
              <button class="btn btn-primary" onclick="PropostasModule.aprovarProposta('${p.id}')" title="Aprovar orçamento e mover para a Fila de Espera" style="padding: 6px 12px; font-size: 0.78rem; background: #10b981; border-color: #10b981; font-weight: 600;">
                ✅ Aprovar
              </button>
              <button class="btn btn-secondary" onclick="PropostasModule.marcarNaoAprovado('${p.id}')" title="Marcar como Não Aprovado e arquivar para registro" style="padding: 6px 10px; font-size: 0.78rem; border-color: rgba(239, 68, 68, 0.5); color: #f87171; background: rgba(239, 68, 68, 0.1); font-weight: 600;">
                ❌ Não Aprovado
              </button>
              <button class="btn btn-secondary btn-icon" onclick="PropostasModule.openEditModal('${p.id}')" style="padding: 6px 8px; font-size: 0.78rem;" title="Editar orçamento">
                ✏️
              </button>
              <button class="btn btn-secondary" onclick="PropostasModule.visualizarProposta('${p.id}')" style="padding: 6px 10px; font-size: 0.78rem;" title="Visualizar orçamento formatado / PDF">
                📄 Ver
              </button>
              <button class="btn btn-secondary btn-icon" onclick="PropostasModule.deleteProposta('${p.id}')" title="Excluir orçamento">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  renderNaoAprovados() {
    const propostas = StorageService.get('propostas') || [];
    const naoAprovados = propostas.filter(p => this.isNaoAprovado(p));

    const qtdEl = document.getElementById('propostas-nao-aprov-qtd');
    if (qtdEl) qtdEl.textContent = naoAprovados.length;
    const totalBadge = document.getElementById('propostas-nao-aprov-total-badge');
    if (totalBadge) totalBadge.textContent = naoAprovados.length;

    const container = document.getElementById('propostas-nao-aprovadas-container');
    if (!container) return;

    if (naoAprovados.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 48px 20px; color: var(--text-muted);">
          <div style="font-size: 2.2rem; margin-bottom: 12px;">🗂️</div>
          <h4 style="color: var(--text-primary); margin-bottom: 6px;">Nenhum orçamento não aprovado</h4>
          <p style="font-size: 0.88rem; max-width: 480px; margin: 0 auto;">
            Quando você clicar em <strong>❌ Não Aprovado</strong> em um orçamento, ele será arquivado aqui para registro e consulta futura.
          </p>
        </div>
      `;
      return;
    }

    const termoBusca = (document.getElementById('prop-nao-aprov-busca')?.value || '').toLowerCase().trim();
    let filtradas = [...naoAprovados];
    if (termoBusca) {
      filtradas = filtradas.filter(p =>
        (p.cliente || '').toLowerCase().includes(termoBusca) ||
        (p.titulo || '').toLowerCase().includes(termoBusca) ||
        (p.telefone || '').includes(termoBusca)
      );
    }

    if (filtradas.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px 20px; color: var(--text-muted);">
          <div style="font-size: 1.8rem; margin-bottom: 8px;">🔍</div>
          <div style="font-size: 0.95rem;">Nenhum orçamento arquivado localizado para esta busca.</div>
        </div>
      `;
      return;
    }

    filtradas.sort((a, b) => ((b.criada_em || '') > (a.criada_em || '') ? 1 : -1));

    container.innerHTML = filtradas.map(p => {
      const itensList = (p.itens && p.itens.length > 0) ? p.itens : [];
      const itensHtml = itensList.length > 0
        ? itensList.map((i, idx) => {
            const corStr = i.cor ? ` <span style="color: #38bdf8;">[${App.escapeHtml(i.cor)}]</span>` : '';
            return `
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(148, 163, 184, 0.16); border-radius: 7px; padding: 7px 10px;">
                <div style="flex: 1; min-width: 0;">
                  <div>• <strong>${i.quantidade || 1}x</strong> ${App.escapeHtml(i.produto_nome || 'Item')}${corStr}</div>
                  ${i.personalizacao && i.personalizacao.trim() ? `<div style="font-size: 0.75rem; color: #cbd5e1; margin-top: 2px; white-space: pre-line;">${App.escapeHtml(i.personalizacao.trim())}</div>` : ''}
                </div>
                ${i.foto_anexo ? `
                  <img src="${i.foto_anexo}" alt="Item ${idx + 1}" onclick="App.openOrderItemPhoto('propostas', '${p.id}', ${idx})" title="Clique para ampliar"
                       style="width: 40px; height: 40px; object-fit: cover; border-radius: 6px; border: 1px solid rgba(239, 68, 68, 0.4); cursor: pointer; flex-shrink: 0;">
                ` : ''}
              </div>
            `;
          }).join('')
        : `<div style="color: var(--text-muted);">${App.escapeHtml(p.escopo || 'Itens personalizados')}</div>`;

      return `
        <div class="panel-box" style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between; border-color: rgba(239, 68, 68, 0.35); background: rgba(239, 68, 68, 0.03);">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 8px; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <span class="status-badge" style="background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5);">
                  ❌ Não Aprovado
                </span>
                ${p.categoria ? `
                  <span class="badge-cor-tag" style="background: rgba(148, 163, 184, 0.14); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.35); font-size: 0.72rem; padding: 2px 8px; border-radius: 999px;">
                    🏷️ ${App.escapeHtml(p.categoria)}
                  </span>
                ` : ''}
              </div>
              <span style="font-size: 0.75rem; color: var(--text-muted);">${App.formatDate(p.criada_em)}</span>
            </div>

            <h4 style="font-family: var(--font-display); font-size: 1.05rem; color: var(--text-primary); margin: 6px 0 4px 0;">
              ${App.escapeHtml(p.titulo || 'Orçamento Comercial')}
            </h4>
            <div style="font-size: 0.85rem; color: #fca5a5; margin-bottom: 8px; font-weight: 600;">
              👤 Cliente: ${App.escapeHtml(p.cliente)} ${p.telefone ? `<span style="color: var(--text-muted); font-size: 0.78rem;">(${App.escapeHtml(p.telefone)})</span>` : ''}
            </div>

            <div style="font-size: 0.8rem; color: var(--text-secondary); line-height: 1.4; margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px;">
              ${itensHtml}
            </div>
          </div>

          <div style="border-top: 1px solid var(--border); padding-top: 12px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
            <div>
              <div style="font-size: 0.68rem; color: var(--text-muted);">Valor Orçado</div>
              <div style="font-size: 1.1rem; font-weight: 700; color: var(--text-secondary);">${App.formatMoney(p.investimento)}</div>
            </div>

            <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
              <button class="btn btn-secondary" onclick="PropostasModule.reabrirProposta('${p.id}')" title="Reabrir e retornar para Orçamentos em aberto" style="padding: 6px 10px; font-size: 0.76rem; border-color: rgba(168, 85, 247, 0.5); color: #c084fc; background: rgba(168, 85, 247, 0.12); font-weight: 600;">
                ↩️ Reabrir
              </button>
              <button class="btn btn-secondary" onclick="PropostasModule.visualizarProposta('${p.id}')" style="padding: 6px 10px; font-size: 0.76rem;" title="Visualizar orçamento formatado / PDF">
                📄 Ver
              </button>
              <button class="btn btn-secondary btn-icon" onclick="PropostasModule.deleteProposta('${p.id}')" title="Excluir definitivamente" style="color: #f87171;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  marcarNaoAprovado(id) {
    const p = (StorageService.get('propostas') || []).find(item => item.id === id);
    if (!p) return;

    if (!confirm(`Marcar o orçamento de "${p.cliente || 'Cliente'}" como Não Aprovado?\n\nEle será arquivado na página "Não Aprovados" para registro e eventual filamento reservado será devolvido ao estoque.`)) {
      return;
    }

    if (p.itens && typeof EncomendasModule !== 'undefined' && EncomendasModule.estornarFilamentosItens) {
      EncomendasModule.estornarFilamentosItens(p.itens);
    }

    StorageService.update('propostas', id, {
      status: 'Não Aprovado',
      itens: p.itens || []
    });

    App.toast('Orçamento arquivado em "Não Aprovados" para registro. 🗂️', 'info');
    this.renderList();
  },

  reabrirProposta(id) {
    const p = (StorageService.get('propostas') || []).find(item => item.id === id);
    if (!p) return;

    StorageService.update('propostas', id, {
      status: 'Aguardando Aprovação'
    });

    App.toast(`Orçamento de "${p.cliente || 'Cliente'}" reaberto e movido para Orçamentos! ↩️`, 'success');
    this.renderList();
  },

  openNewModal() {
    document.getElementById('prop-form-id').value = '';
    const titleEl = document.getElementById('prop-modal-title');
    if (titleEl) titleEl.textContent = 'Novo Orçamento Comercial';

    document.getElementById('prop-cliente').value = '';
    document.getElementById('prop-contato').value = '';
    document.getElementById('prop-telefone').value = '';

    // Popula categorias cadastradas dinamicamente (igual na Nova Encomenda)
    const catSelect = document.getElementById('prop-categoria');
    if (catSelect) {
      const cats = StorageService.getCategoriasProducao();
      catSelect.innerHTML = cats.map(c => `<option value="${App.escapeHtml(c)}">${App.escapeHtml(c)}</option>`).join('');
      catSelect.value = cats[0] || '3D';
    }

    const padroes = StorageService.getPadroesOrcamentoPedido();
    const hojeIso = new Date().toISOString().split('T')[0];
    const diasEntrega = parseInt(padroes.pedido_dias_entrega, 10);
    const dias = Number.isFinite(diasEntrega) && diasEntrega >= 0 ? diasEntrega : 5;
    const dataEntregaSug = new Date(Date.now() + dias * 24 * 3600 * 1000).toISOString().split('T')[0];

    document.getElementById('prop-titulo').value = padroes.orcamento_titulo || '';
    document.getElementById('prop-data-orcamento').value = hojeIso;
    document.getElementById('prop-data-confirmacao').value = '';
    document.getElementById('prop-data-entrega').value = dataEntregaSug;
    document.getElementById('prop-escopo').value = padroes.orcamento_escopo || '';
    document.getElementById('prop-metodo').value = padroes.orcamento_metodo || '';
    document.getElementById('prop-prazo').value = padroes.orcamento_prazo || '';
    document.getElementById('prop-condicoes').value = padroes.orcamento_condicoes || '';

    propostaFotoTemp = { dataUrl: '', nome: '' };
    this.renderFotoPreview();

    propostaItensTemp = [
      {
        produto_nome: '',
        cor: '',
        personalizacao: '',
        observacao: '',
        quantidade: 1,
        preco_unitario: 0,
        subtotal: 0,
        foto_anexo: '',
        foto_nome: ''
      }
    ];

    this.renderItensTable();
    App.openModal('modal-proposta');
  },

  openEditModal(id) {
    const p = StorageService.get('propostas').find(item => item.id === id);
    if (!p) return;

    document.getElementById('prop-form-id').value = p.id;
    const titleEl = document.getElementById('prop-modal-title');
    if (titleEl) titleEl.textContent = 'Editar Orçamento Comercial';

    document.getElementById('prop-cliente').value = p.cliente || '';
    document.getElementById('prop-contato').value = p.contato || '';
    document.getElementById('prop-telefone').value = p.telefone || '';

    // Popula categorias cadastradas dinamicamente (igual na Nova Encomenda)
    const catSelect = document.getElementById('prop-categoria');
    if (catSelect) {
      const cats = StorageService.getCategoriasProducao();
      catSelect.innerHTML = cats.map(c => `<option value="${App.escapeHtml(c)}">${App.escapeHtml(c)}</option>`).join('');
      catSelect.value = p.categoria || cats[0] || '3D';
    }

    document.getElementById('prop-titulo').value = p.titulo || '';
    document.getElementById('prop-data-orcamento').value = p.data_orcamento || (p.criada_em ? p.criada_em.split('T')[0] : '');
    document.getElementById('prop-data-confirmacao').value = p.data_confirmacao || '';
    document.getElementById('prop-data-entrega').value = p.data_entrega || '';
    document.getElementById('prop-escopo').value = p.escopo || '';
    document.getElementById('prop-metodo').value = p.metodo || '';
    document.getElementById('prop-prazo').value = p.prazo || '';
    document.getElementById('prop-condicoes').value = p.condicoes || '';

    propostaFotoTemp = {
      dataUrl: p.foto_anexo || '',
      nome: p.foto_nome || (p.foto_anexo ? 'anexo-orcamento.jpg' : '')
    };
    this.renderFotoPreview();

    propostaItensTemp = (p.itens && p.itens.length > 0)
      ? p.itens.map(it => ({
          produto_nome: it.produto_nome || '',
          cor: it.cor || '',
          personalizacao: it.personalizacao || '',
          observacao: it.observacao || it.obs || '',
          quantidade: Number(it.quantidade) || 1,
          preco_unitario: Number(it.preco_unitario) || 0,
          subtotal: Number(it.subtotal) || 0,
          foto_anexo: it.foto_anexo || '',
          foto_nome: it.foto_nome || ''
        }))
      : [
          {
            produto_nome: p.titulo || 'Item Personalizado',
            cor: '',
            personalizacao: p.escopo || '',
            observacao: '',
            quantidade: 1,
            preco_unitario: Number(p.investimento) || 0,
            subtotal: Number(p.investimento) || 0,
            foto_anexo: p.foto_anexo || '',
            foto_nome: p.foto_nome || ''
          }
        ];

    this.renderItensTable();
    App.openModal('modal-proposta');
  },

  addItemRow() {
    propostaItensTemp.push({
      produto_nome: '',
      cor: '',
      personalizacao: '',
      observacao: '',
      quantidade: 1,
      preco_unitario: 0,
      subtotal: 0,
      foto_anexo: '',
      foto_nome: ''
    });
    this.renderItensTable();
  },

  async onItemFotoSelected(idx, input) {
    const file = input?.files?.[0];
    if (!file || !propostaItensTemp[idx]) return;
    try {
      const res = await App.compressImageFile(file);
      propostaItensTemp[idx].foto_anexo = res.dataUrl;
      propostaItensTemp[idx].foto_nome = res.nome;
      this.renderItensTable();
      App.toast(`Foto anexada ao Item #${idx + 1}! 📷`, 'success');
    } catch (err) {
      console.error('Erro ao anexar foto ao item:', err);
      App.toast('Não foi possível carregar a imagem.', 'error');
    }
    input.value = '';
  },

  abrirItemFotoPreview(idx) {
    const it = propostaItensTemp[idx];
    if (!it || !it.foto_anexo) return;
    App.openImageLightbox(it.foto_anexo, it.produto_nome || `Item #${idx + 1}`, it.foto_nome || `anexo-item-${idx + 1}.jpg`);
  },

  removerItemFoto(idx) {
    if (!propostaItensTemp[idx]) return;
    propostaItensTemp[idx].foto_anexo = '';
    propostaItensTemp[idx].foto_nome = '';
    this.renderItensTable();
  },

  removeItemRow(index) {
    if (propostaItensTemp.length > 1) {
      propostaItensTemp.splice(index, 1);
      this.renderItensTable();
    }
  },

  selecionarHistorico3D(index, historicoId) {
    const item = propostaItensTemp[index];
    if (!item) return;
    if (!historicoId) {
      item.calc_3d_historico_id = '';
      return;
    }
    const historico = StorageService.get('calc_3d_historico') || [];
    const h = historico.find(rec => rec.id === historicoId);
    if (!h) return;

    const precoUnit = Number(h.preco_venda_unitario) || (Number(h.preco_venda_total) / (Number(h.quantidade_pecas) || 1)) || Number(h.custo_unitario) || 0;
    const qtdLote = Math.max(1, Number(h.quantidade_pecas) || 1);
    const gramasUnit = (Number(h.gramas) || 0) / qtdLote;
    item.calc_3d_historico_id = h.id;
    item.calc_3d_filamento_id = h.filamento_id || '';
    item.gramas_unitario = Number(gramasUnit.toFixed(2));
    item.filamentos_usados_unitario = (Array.isArray(h.filamentos_usados) && h.filamentos_usados.length > 0)
      ? h.filamentos_usados.map(u => ({
          filamento_id: u.filamento_id || '',
          cor: u.cor || '',
          material: u.material || '',
          gramas_unitario: Number(((Number(u.gramas) || 0) / qtdLote).toFixed(2))
        }))
      : [];
    item.produto_nome = h.produto_nome || item.produto_nome;
    item.preco_unitario = Number(precoUnit.toFixed(2));
    item.subtotal = (Number(item.quantidade) || 1) * item.preco_unitario;

    // Tenta detectar automaticamente a cor do filamento usado no cálculo 3D
    const coresDisponiveis = StorageService.getCoresDisponiveis() || [];
    const filamentos = StorageService.get('filamentos') || [];
    const fil = h.filamento_id ? filamentos.find(f => f.id === h.filamento_id) : null;
    const corCandidata = fil?.cor || '';
    let corEncontrada = coresDisponiveis.find(c => c.toLowerCase() === corCandidata.toLowerCase());
    if (!corEncontrada && h.filamento_nome) {
      const fnLower = h.filamento_nome.toLowerCase();
      corEncontrada = coresDisponiveis.find(c => fnLower.includes(c.toLowerCase()));
    }
    if (corEncontrada) item.cor = corEncontrada;

    if (h.observacoes && !item.observacao) {
      item.observacao = h.observacoes;
    }

    this.renderItensTable();
    App.toast(`Item 3D carregado: "${item.produto_nome}" (${App.formatMoney(item.preco_unitario)}/un) 🧵`, 'success');
  },

  updateItemField(index, field, value) {
    const item = propostaItensTemp[index];
    if (!item) return;
    item[field] = value;
    if (field === 'produto_nome') {
      const titleEl = document.getElementById(`prop-item-title-${index}`);
      if (titleEl) {
        titleEl.textContent = value.trim() || 'Selecione ou digite o produto';
      }
    }
  },

  updateItemCalc(index, field, value) {
    const item = propostaItensTemp[index];
    if (!item) return;
    item[field] = value;
    const q = Number(item.quantidade) || 0;
    const p = Number(item.preco_unitario) || 0;
    item.subtotal = q * p;

    const subtotalEl = document.getElementById(`prop-item-subtotal-${index}`);
    if (subtotalEl) {
      subtotalEl.textContent = App.formatMoney(item.subtotal);
    }

    const total = propostaItensTemp.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0);
    const totalEl = document.getElementById('prop-itens-total-badge');
    if (totalEl) totalEl.textContent = App.formatMoney(total);
    const invInput = document.getElementById('prop-investimento');
    if (invInput) invInput.value = total;
  },

  renderItensTable() {
    const container = document.getElementById('prop-itens-container') || document.getElementById('prop-itens-tbody');
    if (!container) return;

    // Atualiza opções do datalist com produtos estabelecidos (igual na Nova Encomenda)
    const datalist = document.getElementById('prop-datalist-produtos');
    if (datalist) {
      const prodsEstabelecidos = StorageService.getProdutosEstabelecidos();
      const estoqueItens = StorageService.get('estoque') || [];
      const opcoesUnicas = new Set();
      let optionsHtml = '';
      prodsEstabelecidos.forEach(p => {
        const nome = typeof p === 'object' ? p.nome : p;
        if (nome && !opcoesUnicas.has(nome)) {
          opcoesUnicas.add(nome);
          optionsHtml += `<option value="${App.escapeHtml(nome)}">`;
        }
      });
      estoqueItens.forEach(e => {
        if (e.nome && !opcoesUnicas.has(e.nome)) {
          opcoesUnicas.add(e.nome);
          optionsHtml += `<option value="${App.escapeHtml(e.nome)}">`;
        }
      });
      datalist.innerHTML = optionsHtml;
    }

    // Cores pré-programadas do sistema (igual na Nova Encomenda)
    const coresDisponiveis = StorageService.getCoresDisponiveis();

    // Histórico de Impressões & Produção 3D (sempre sincronizado com a Calculadora de Filamentos)
    const historico3D = [...(StorageService.get('calc_3d_historico') || [])].sort((a, b) =>
      String(a.produto_nome || '').localeCompare(String(b.produto_nome || ''), 'pt-BR', { numeric: true, sensitivity: 'base' })
    );

    let total = 0;

    container.innerHTML = propostaItensTemp.map((item, idx) => {
      total += (Number(item.subtotal) || 0);
      const corAtual = item.cor || '';

      return `
        <div class="prop-item-card" style="background: rgba(255, 255, 255, 0.025); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; padding: 14px 16px; margin-bottom: 14px; box-shadow: 0 4px 14px rgba(0,0,0,0.25);">
          <!-- Topo do Item -->
          <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 0.72rem; font-weight: 800; text-transform: uppercase; padding: 2px 8px; border-radius: 999px; background: rgba(0, 168, 243, 0.18); color: #38bdf8; border: 1px solid rgba(0, 168, 243, 0.45);">
                Item #${idx + 1}
              </span>
              <span id="prop-item-title-${idx}" style="font-size: 0.84rem; font-weight: 600; color: #ffffff;">
                ${App.escapeHtml(item.produto_nome || 'Selecione ou digite o produto')}
              </span>
            </div>
            ${propostaItensTemp.length > 1 ? `
              <button type="button" style="display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; flex-shrink: 0; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.45); color: #f87171; cursor: pointer; padding: 5px 10px; border-radius: 6px; font-size: 0.76rem; font-weight: 600;" 
                      onclick="PropostasModule.removeItemRow(${idx})" title="Remover este item">
                ✕ Excluir Item
              </button>
            ` : ''}
          </div>

          <!-- Puxar item pré-salvo da Calculadora de Filamentos (Histórico 3D) -->
          <div class="form-group" style="margin-bottom: 10px; background: rgba(245, 158, 11, 0.06); border: 1px dashed rgba(245, 158, 11, 0.35); border-radius: 8px; padding: 8px 10px;">
            <label style="font-size: 0.74rem; font-weight: 700; color: #fbbf24; display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 5px;">
              <span>🏷️ Itens Pré-salvos — Tabela de Preço (Histórico 3D)</span>
              <span style="font-size: 0.68rem; font-weight: 600; color: var(--text-muted);">${historico3D.length} ${historico3D.length === 1 ? 'item salvo' : 'itens salvos'}</span>
            </label>
            <select class="form-control" style="height: 36px; font-size: 0.82rem;"
                    onchange="PropostasModule.selecionarHistorico3D(${idx}, this.value)">
              <option value="">${historico3D.length > 0 ? '— Selecionar peça salva no Histórico 3D (preenche nome e preço) —' : 'Nenhum item salvo no Histórico 3D ainda'}</option>
              ${historico3D.map(h => {
                const precoUnit = Number(h.preco_venda_unitario) || (Number(h.preco_venda_total) / (Number(h.quantidade_pecas) || 1)) || Number(h.custo_unitario) || 0;
                const label = `${h.produto_nome || 'Peça 3D'} — ${App.formatMoney(precoUnit)}/un (${h.filamento_nome || '3D'}${h.gramas ? ` • ${h.gramas}g` : ''})`;
                return `<option value="${App.escapeHtml(h.id)}" ${item.calc_3d_historico_id === h.id ? 'selected' : ''}>${App.escapeHtml(label)}</option>`;
              }).join('')}
            </select>
          </div>

          <!-- Linha 1: Produto Pré-programado e Cor Pré-programada -->
          <div class="form-row" style="margin-bottom: 10px;">
            <div class="form-group" style="margin-bottom: 0;">
              <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Produto *</label>
              <input type="text" list="prop-datalist-produtos" class="form-control" style="height: 38px;" 
                     value="${App.escapeHtml(item.produto_nome || '')}" 
                     placeholder="Selecione da lista ou digite..." 
                     oninput="PropostasModule.updateItemField(${idx}, 'produto_nome', this.value)">
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Cor</label>
              <select class="form-control" style="height: 38px;" 
                      onchange="PropostasModule.updateItemField(${idx}, 'cor', this.value)">
                <option value="">(Sem cor / Padrão)</option>
                ${coresDisponiveis.map(c => `
                  <option value="${App.escapeHtml(c)}" ${c === corAtual ? 'selected' : ''}>
                    ${App.escapeHtml(c)}
                  </option>
                `).join('')}
              </select>
            </div>
          </div>

          <!-- Linha 2: Personalização / Detalhes (campo amplo multi-linha) -->
          <div class="form-group" style="margin-bottom: 10px;">
            <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Personalização / Detalhes</label>
            <textarea class="form-control" rows="3" style="min-height: 82px; resize: vertical; line-height: 1.45;" 
                      placeholder="Ex: Nome da Aniversariante, Frase, Logo, Fonte, Medidas, Posição da gravação..." 
                      oninput="PropostasModule.updateItemField(${idx}, 'personalizacao', this.value)">${App.escapeHtml(item.personalizacao || '')}</textarea>
          </div>

          <!-- Linha 2B: Observação do Item -->
          <div class="form-group" style="margin-bottom: 10px;">
            <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Observação do Item</label>
            <input type="text" class="form-control" style="height: 38px;" 
                   value="${App.escapeHtml(item.observacao || '')}" 
                   placeholder="Ex: Acabamento especial, tamanho, embalagem..." 
                   oninput="PropostasModule.updateItemField(${idx}, 'observacao', this.value)">
          </div>

          <!-- Linha 2C: Foto / Arte de Referência individual deste Item -->
          <div class="form-group" style="margin-bottom: 12px;">
            <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary); display: flex; align-items: center; gap: 5px;">
              <span>📷</span> Foto / Arte de Referência (Item #${idx + 1})
            </label>
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: rgba(255,255,255,0.02); border: 1px dashed rgba(56, 189, 248, 0.35); border-radius: 6px; padding: 8px 10px;">
              <input type="file" id="prop-item-foto-input-${idx}" accept="image/*" style="display: none;" onchange="PropostasModule.onItemFotoSelected(${idx}, this)">
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('prop-item-foto-input-${idx}').click()" style="font-size: 0.76rem; padding: 5px 10px;">
                📎 ${item.foto_anexo ? 'Trocar Foto' : 'Inserir Foto'}
              </button>
              ${item.foto_anexo ? `
                <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 160px;">
                  <img src="${item.foto_anexo}" alt="Referência Item #${idx + 1}" onclick="PropostasModule.abrirItemFotoPreview(${idx})" title="Clique para ampliar em tela cheia e baixar"
                       style="width: 42px; height: 42px; object-fit: cover; border-radius: 6px; border: 1.5px solid rgba(56, 189, 248, 0.55); cursor: pointer;">
                  <div style="flex: 1; min-width: 0;">
                    <div style="font-size: 0.74rem; color: #ffffff; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${App.escapeHtml(item.foto_nome || 'foto-anexo.jpg')}</div>
                    <div style="font-size: 0.66rem; color: var(--text-muted);">Clique na foto para ampliar</div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-icon" onclick="PropostasModule.removerItemFoto(${idx})" title="Remover foto deste item" style="padding: 4px 7px; color: #f87171;">
                    🗑️
                  </button>
                </div>
              ` : `
                <span style="font-size: 0.73rem; color: var(--text-muted);">Opcional — arte ou foto de referência exclusiva deste item</span>
              `}
            </div>
          </div>

          <!-- Linha 3: Quantidade, Valor Unitário e Subtotal -->
          <div class="form-row" style="margin-bottom: 0; align-items: flex-end;">
            <div class="form-group" style="margin-bottom: 0;">
              <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Quantidade</label>
              <input type="number" min="1" class="form-control" style="height: 38px;" 
                     value="${item.quantidade || 1}" 
                     oninput="PropostasModule.updateItemCalc(${idx}, 'quantidade', this.value)">
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Valor Unitário (R$)</label>
              <input type="number" step="0.5" class="form-control" style="height: 38px;" 
                     value="${item.preco_unitario || 0}" 
                     oninput="PropostasModule.updateItemCalc(${idx}, 'preco_unitario', this.value)">
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label style="font-size: 0.78rem; font-weight: 600; color: var(--text-primary);">Subtotal</label>
              <div id="prop-item-subtotal-${idx}" style="height: 38px; display: flex; align-items: center; font-size: 1.05rem; font-weight: 700; color: #34d399; background: rgba(0,0,0,0.25); border: 1px solid var(--border); border-radius: 6px; padding: 0 12px;">
                ${App.formatMoney(item.subtotal || 0)}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    const totalBadge = document.getElementById('prop-itens-total-badge');
    if (totalBadge) totalBadge.textContent = App.formatMoney(total);

    const invInput = document.getElementById('prop-investimento');
    if (invInput) invInput.value = total;
  },

  save(aprovarDireto = false) {
    const idExistente = document.getElementById('prop-form-id')?.value;
    const cliente = document.getElementById('prop-cliente').value.trim();
    const contato = document.getElementById('prop-contato').value.trim();
    const telefone = document.getElementById('prop-telefone').value.trim();
    const categoria = document.getElementById('prop-categoria')?.value || '3D';
    const titulo = document.getElementById('prop-titulo').value.trim();
    const data_orcamento = document.getElementById('prop-data-orcamento')?.value || new Date().toISOString().split('T')[0];
    const data_confirmacao = document.getElementById('prop-data-confirmacao')?.value || '';
    const data_entrega = document.getElementById('prop-data-entrega')?.value || '';
    const escopo = document.getElementById('prop-escopo').value.trim();
    const metodo = document.getElementById('prop-metodo').value.trim();
    const prazo = document.getElementById('prop-prazo').value.trim();
    const condicoes = document.getElementById('prop-condicoes').value.trim();

    const investimentoTotal = propostaItensTemp.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0);

    if (!cliente) {
      App.toast('Por favor, informe o cliente do orçamento.', 'error');
      return;
    }

    if (investimentoTotal <= 0) {
      App.toast('Adicione ao menos um item com valor no orçamento.', 'error');
      return;
    }

    const payload = {
      cliente,
      contato,
      telefone,
      categoria,
      titulo: titulo || 'Orçamento de Produtos Personalizados',
      data_orcamento,
      data_confirmacao,
      data_entrega,
      escopo,
      metodo,
      prazo: prazo || '5 a 7 dias úteis',
      investimento: investimentoTotal,
      condicoes,
      status: 'Aguardando Aprovação',
      foto_anexo: propostaFotoTemp.dataUrl || null,
      foto_nome: propostaFotoTemp.nome || null,
      itens: JSON.parse(JSON.stringify(propostaItensTemp))
    };

    App.closeModal('modal-proposta');

    // Se estava editando um orçamento já salvo, estorna eventual baixa anterior de filamento para recalcular com precisão
    if (idExistente && typeof EncomendasModule !== 'undefined' && EncomendasModule.estornarFilamentosItens) {
      const propAntiga = (StorageService.get('propostas') || []).find(pr => pr.id === idExistente);
      if (propAntiga && propAntiga.itens) {
        EncomendasModule.estornarFilamentosItens(propAntiga.itens);
      }
      payload.itens.forEach(it => {
        it.filamento_deduzido_id = null;
        it.filamento_deduzido_g = 0;
        it.filamentos_deduzidos = [];
      });
    }

    if (aprovarDireto === true) {
      // Vai direto para a Fila de Espera em Encomendas SEM inserir em "propostas"
      // (Se estava editando um orçamento já salvo, remove o antigo de "propostas")
      this.converterParaEncomenda(payload, idExistente || null);
    } else {
      // Deduz o peso dos itens do Histórico 3D no estoque de filamentos da cor correspondente
      let baixasFil = [];
      if (typeof EncomendasModule !== 'undefined' && EncomendasModule.deduzirFilamentosItens) {
        baixasFil = EncomendasModule.deduzirFilamentosItens(payload.itens);
      }

      if (idExistente) {
        StorageService.update('propostas', idExistente, payload);
      } else {
        payload.criada_em = new Date().toISOString();
        StorageService.insert('propostas', payload);
      }
      let msg = 'Orçamento salvo com sucesso! Permanece na aba Orçamentos até ser aprovado.';
      if (baixasFil.length > 0) {
        msg += ` 🧵 Filamento: ${baixasFil.join(', ')}`;
      }
      App.toast(msg, 'success');
      this.renderList();
    }
  },

  aprovarProposta(id) {
    const p = StorageService.get('propostas').find(item => item.id === id);
    if (!p) return;
    this.converterParaEncomenda(p, id);
  },

  async onFotoSelected(input) {
    const file = input?.files?.[0];
    if (!file) return;
    try {
      const res = await App.compressImageFile(file);
      propostaFotoTemp = res;
      this.renderFotoPreview();
      App.toast('Foto anexada ao orçamento! 📷', 'success');
    } catch (err) {
      console.error('Erro ao processar foto do orçamento:', err);
      App.toast('Não foi possível carregar a imagem.', 'error');
    }
    input.value = '';
  },

  renderFotoPreview() {
    const box = document.getElementById('prop-foto-preview-box');
    const img = document.getElementById('prop-foto-preview-img');
    const nome = document.getElementById('prop-foto-preview-nome');
    const hint = document.getElementById('prop-foto-empty-hint');

    if (propostaFotoTemp.dataUrl) {
      if (img) img.src = propostaFotoTemp.dataUrl;
      if (nome) nome.textContent = propostaFotoTemp.nome || 'anexo.jpg';
      if (box) box.style.display = 'flex';
      if (hint) hint.style.display = 'none';
    } else {
      if (img) img.src = '';
      if (box) box.style.display = 'none';
      if (hint) hint.style.display = 'inline';
    }
  },

  abrirFotoPreview() {
    if (!propostaFotoTemp.dataUrl) return;
    App.openImageLightbox(propostaFotoTemp.dataUrl, propostaFotoTemp.nome || 'Foto do Orçamento', propostaFotoTemp.nome || 'anexo-orcamento.jpg');
  },

  removerFoto() {
    propostaFotoTemp = { dataUrl: '', nome: '' };
    this.renderFotoPreview();
  },

  converterParaEncomenda(p, idPropostaParaExcluir = null) {
    // Calcula prazo padrão de entrega (7 dias à frente)
    const dataEntregaDefault = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().split('T')[0];

    const itensEncomenda = (p.itens && p.itens.length > 0)
      ? p.itens.map(it => ({
          produto_nome: it.produto_nome || '',
          cor: it.cor || '',
          personalizacao: it.personalizacao || '',
          observacao: it.observacao || '',
          quantidade: Number(it.quantidade) || 1,
          preco_unitario: Number(it.preco_unitario) || 0,
          subtotal: Number(it.subtotal) || 0,
          foto_anexo: it.foto_anexo || '',
          foto_nome: it.foto_nome || '',
          calc_3d_historico_id: it.calc_3d_historico_id || '',
          calc_3d_filamento_id: it.calc_3d_filamento_id || '',
          gramas_unitario: Number(it.gramas_unitario) || 0,
          filamentos_usados_unitario: Array.isArray(it.filamentos_usados_unitario) ? it.filamentos_usados_unitario : [],
          filamentos_deduzidos: Array.isArray(it.filamentos_deduzidos) ? it.filamentos_deduzidos : [],
          filamento_deduzido_id: it.filamento_deduzido_id || null,
          filamento_deduzido_g: Number(it.filamento_deduzido_g) || 0
        }))
      : [{
          produto_nome: p.titulo || 'Pedido Personalizado',
          cor: '',
          personalizacao: p.escopo || '',
          observacao: '',
          quantidade: 1,
          preco_unitario: Number(p.investimento) || 0,
          subtotal: Number(p.investimento) || 0,
          foto_anexo: p.foto_anexo || '',
          foto_nome: p.foto_nome || ''
        }];

    const hojeIso = new Date().toISOString().split('T')[0];
    const novaEncomenda = {
      cliente_nome: p.cliente,
      categoria: p.categoria || '3D',
      telefone: p.telefone || p.contato || '',
      data_orcamento: p.data_orcamento || (p.criada_em ? p.criada_em.split('T')[0] : hojeIso),
      data_confirmacao: p.data_confirmacao || hojeIso,
      data_pedido: p.data_confirmacao || hojeIso,
      data_entrega_prevista: p.data_entrega || dataEntregaDefault,
      status: 'Fila', // Fila de Espera!
      pagamento_status: 'Pendente',
      forma_pagamento: 'Pix',
      valor_total: Number(p.investimento) || 0,
      valor_pago: 0,
      observacoes: '',
      responsavel: StorageService.getActiveProprietario(),
      foto_anexo: p.foto_anexo || null,
      foto_nome: p.foto_nome || null,
      itens: itensEncomenda
    };

    // Dá baixa automática no estoque para os materiais dos itens da encomenda convertida
    const baixas = [];
    if (typeof EncomendasModule !== 'undefined' && EncomendasModule.encontrarItemEstoque) {
      novaEncomenda.itens.forEach(item => {
        const mat = EncomendasModule.encontrarItemEstoque(item.produto_nome, item.cor);
        if (mat) {
          const qtdADeduzir = Number(item.quantidade) || 0;
          const matAtual = StorageService.get('estoque').find(m => m.id === mat.id) || mat;
          const novoSaldo = Math.max(0, Number(matAtual.quantidade_atual) - qtdADeduzir);
          StorageService.update('estoque', mat.id, { quantidade_atual: novoSaldo });
          item.estoque_item_id = mat.id;
          item.estoque_item_nome = mat.nome;
          item.qtd_deduzida_estoque = qtdADeduzir;
          baixas.push(`${qtdADeduzir}x ${mat.nome} (restam ${novoSaldo} ${mat.unidade})`);
        }
      });
      if (EncomendasModule.deduzirFilamentosItens) {
        const baixasFil = EncomendasModule.deduzirFilamentosItens(novaEncomenda.itens);
        baixasFil.forEach(b => baixas.push(`🧵 ${b}`));
      }
      if (baixas.length > 0) {
        window.dispatchEvent(new CustomEvent('seven_data_updated', { detail: { table: 'estoque' } }));
        if (typeof EstoqueModule !== 'undefined' && EstoqueModule.render) EstoqueModule.render();
        if (typeof App !== 'undefined' && App.renderDashboard) App.renderDashboard();
      }
    }

    // 1. Cria a encomenda diretamente na "Fila de Espera"
    StorageService.insert('encomendas', novaEncomenda);

    // 2. Se veio de um orçamento já salvo em "propostas", remove-o para não ficar duplicado em Orçamentos
    if (idPropostaParaExcluir) {
      StorageService.delete('propostas', idPropostaParaExcluir);
    }

    let toastMsg = 'Pedido salvo diretamente na Fila de Espera em Encomendas! 🎉';
    if (baixas.length > 0) {
      toastMsg += ` 📦 Estoque: ${baixas.join(', ')}`;
    }
    App.toast(toastMsg, 'success');
    App.closeModal('modal-preview-proposta');
    App.closeModal('modal-proposta');

    // Atualiza imediatamente a lista da tela de Orçamentos
    this.renderList();

    // Redireciona imediatamente para a tela de Encomendas & Produção na subaba "Fila de Espera"
    setTimeout(() => {
      this.irParaFilaDeEspera();
    }, 350);
  },

  irParaFilaDeEspera() {
    App.navigate('encomendas');

    // Se estiver filtrando apenas finalizadas, restaura a visão principal para exibir a fila
    const filtroStatus = document.getElementById('filtro-enc-status');
    if (filtroStatus && filtroStatus.value === 'Finalizadas') {
      filtroStatus.value = '';
    }

    if (typeof EncomendasModule !== 'undefined' && EncomendasModule.render) {
      EncomendasModule.render();
    }

    // Rola suavemente até o container do grupo "Fila de Espera" e aplica pulso visual
    setTimeout(() => {
      const grupoFila = document.getElementById('grupo-enc-Fila');
      if (grupoFila) {
        grupoFila.scrollIntoView({ behavior: 'smooth', block: 'start' });
        grupoFila.style.transition = 'box-shadow 0.4s ease, border-color 0.4s ease';
        const originalBorder = grupoFila.style.borderColor;
        const originalShadow = grupoFila.style.boxShadow;
        grupoFila.style.borderColor = '#fbbf24';
        grupoFila.style.boxShadow = '0 0 28px rgba(245, 158, 11, 0.5)';
        setTimeout(() => {
          grupoFila.style.borderColor = originalBorder;
          grupoFila.style.boxShadow = originalShadow;
        }, 2200);
      }
    }, 180);
  },

  visualizarProposta(id) {
    const p = StorageService.get('propostas').find(item => item.id === id);
    if (!p) return;

    const config = StorageService.getConfig();
    const viewContainer = document.getElementById('proposta-preview-content');
    const actionsContainer = document.getElementById('preview-modal-actions');
    if (!viewContainer) return;

    // Atualiza botões do cabeçalho do preview
    if (actionsContainer) {
      actionsContainer.innerHTML = `
        <button class="btn prop-act-btn" onclick="PropostasModule.enviarWhatsApp('${p.id}')" style="background: #25d366; border-color: #25d366; color: #ffffff; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 2px 8px rgba(37, 211, 102, 0.25);">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" style="flex-shrink: 0;"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          <span>Enviar PDF (Whats)</span>
        </button>
        <button class="btn btn-primary prop-act-btn" onclick="PropostasModule.aprovarProposta('${p.id}')" style="background: #10b981; border-color: #10b981; font-weight: 600;">
          ✅ Aprovar p/ Fila
        </button>
        <button class="btn btn-secondary prop-act-btn" onclick="PropostasModule.imprimirPropostaAtual()" style="color: #0f172a; background: #e2e8f0; border-color: #cbd5e1;">🖨️ Imprimir / PDF</button>
        <button class="btn btn-secondary prop-act-btn" onclick="App.closeModal('modal-preview-proposta')" style="color: #0f172a; background: #f1f5f9; border-color: #cbd5e1;">✕ Fechar</button>
      `;
    }

    viewContainer.innerHTML = this.buildPropostaDocumentHtml(p, config);

    App.openModal('modal-preview-proposta');
  },

  buildPropostaDocumentHtml(p, config) {
    const itensList = p.itens && p.itens.length > 0 ? p.itens : [];
    const temFotoItem = itensList.some(it => !!it.foto_anexo);

    return `
      <div class="prop-preview-header" style="background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); color: #0f172a; border: 1px solid #bae6fd; border-bottom: 3px solid #0284c7; border-radius: 10px; padding: 20px 24px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
        <div style="display: flex; align-items: center; gap: 12px; min-width: 0;">
          <img src="logomarca.png" alt="${App.escapeHtml(config.nomeEmpresa || 'Seven Personalizados')}" style="height: 46px; width: auto; display: block; flex-shrink: 0;">
          <div style="min-width: 0;">
            <div style="font-family: var(--font-display); font-size: 1.2rem; font-weight: 900; letter-spacing: 0.04em; color: #0f172a; line-height: 1.15;">
              ${App.escapeHtml((config.nomeEmpresa || 'Seven Personalizados').toUpperCase())}
            </div>
            <p style="color: #475569; font-size: 0.8rem; margin: 4px 0 0 0;">${App.escapeHtml(config.slogan || 'Corte a Laser, Impressão 3D e Brindes Especiais')}</p>
          </div>
        </div>
        <div class="prop-preview-contact" style="text-align: right; font-size: 0.82rem; color: #1e293b; line-height: 1.55; word-break: break-word;">
          <div><strong style="color: #0284c7;">WhatsApp:</strong> ${App.escapeHtml(config.telefone || '')}</div>
          <div><strong style="color: #0284c7;">E-mail:</strong> ${App.escapeHtml(config.email || '')}</div>
          <div><strong style="color: #0284c7;">Emissão:</strong> ${App.formatDate(p.criada_em)}</div>
          <div><strong style="color: ${this.isNaoAprovado(p) ? '#dc2626' : '#b45309'};">Status:</strong> ${this.isNaoAprovado(p) ? 'Não Aprovado' : 'Aguardando Aprovação'}</div>
        </div>
      </div>

      <div class="prop-preview-card" style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin-bottom: 18px;">
        <div style="font-size: 0.74rem; text-transform: uppercase; color: #0284c7; font-weight: 700; letter-spacing: 0.05em;">Orçamento Comercial Preparado Para</div>
        <div style="font-size: 1.2rem; font-weight: 700; color: #0f172a; margin-top: 3px;">${App.escapeHtml(p.cliente)}</div>
        ${p.contato ? `<div style="font-size: 0.86rem; color: #475569;">A/C: ${App.escapeHtml(p.contato)} ${p.telefone ? `(${p.telefone})` : ''}</div>` : ''}
        ${p.categoria ? `<div style="font-size: 0.8rem; color: #64748b; margin-top: 3px;">Categoria de Produção: <strong style="color: #0284c7;">${App.escapeHtml(p.categoria)}</strong></div>` : ''}
      </div>

      <div class="prop-preview-section" style="margin-bottom: 18px;">
        <h3 style="color: #0f172a; font-size: 1rem; margin-bottom: 6px; border-left: 4px solid #0284c7; padding-left: 10px;">1. Objetivo e Escopo da Solução</h3>
        <p style="color: #334155; font-size: 0.9rem; line-height: 1.55; white-space: pre-line; margin: 0;">${App.escapeHtml(p.escopo)}</p>
      </div>

      <!-- TABELA DE ITENS DETALHADOS NO PDF/IMPRESSÃO -->
      ${itensList.length > 0 ? `
        <div class="prop-preview-section" style="margin-bottom: 20px;">
          <h3 style="color: #0f172a; font-size: 1rem; margin-bottom: 8px; border-left: 4px solid #0284c7; padding-left: 10px;">
            2. Itens do Orçamento & Especificações Técnicas
          </h3>
          <div class="prop-preview-table-wrap" style="width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid #e2e8f0; border-radius: 8px;">
            <table style="width: 100%; min-width: 520px; border-collapse: collapse; font-size: 0.86rem;">
              <thead>
                <tr style="background: #f1f5f9; color: #334155; text-align: left; border-bottom: 2px solid #cbd5e1;">
                  ${temFotoItem ? '<th style="padding: 9px 10px; width: 72px; text-align: center;">Imagem</th>' : ''}
                  <th style="padding: 9px 10px;">Produto / Item</th>
                  <th style="padding: 9px 10px; width: 90px;">Cor</th>
                  <th style="padding: 9px 10px;">Personalização & Detalhes</th>
                  <th style="padding: 9px 10px; text-align: center; width: 50px;">Qtd</th>
                  <th style="padding: 9px 10px; text-align: right; width: 92px;">Valor Unit.</th>
                  <th style="padding: 9px 10px; text-align: right; width: 102px;">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                ${itensList.map((item, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0; color: #1e293b;">
                    ${temFotoItem ? `
                      <td style="padding: 6px 8px; text-align: center; vertical-align: middle;">
                        ${item.foto_anexo ? `
                          <img src="${item.foto_anexo}" alt="${App.escapeHtml(item.produto_nome || 'Referência')}"
                               onclick="PropostasModule.abrirFotoItemPreview('${p.id}', ${idx})"
                               title="Clique para ampliar"
                               style="width: 58px; height: 58px; object-fit: cover; border-radius: 6px; border: 1px solid #cbd5e1; cursor: pointer; display: block; margin: 0 auto;">
                        ` : '<span style="color: #94a3b8; font-size: 0.78rem;">—</span>'}
                      </td>
                    ` : ''}
                    <td style="padding: 8px 10px; font-weight: 600;">${App.escapeHtml(item.produto_nome || 'Item')}</td>
                    <td style="padding: 8px 10px; color: #0284c7; font-weight: 600;">${item.cor ? App.escapeHtml(item.cor) : '<span style="color:#94a3b8;">—</span>'}</td>
                    <td style="padding: 8px 10px; color: #475569;">
                      ${App.escapeHtml(item.personalizacao || 'Padrão')}
                      ${item.observacao ? `<br><small style="color: #64748b; font-style: italic;">Obs: ${App.escapeHtml(item.observacao)}</small>` : ''}
                    </td>
                    <td style="padding: 8px 10px; text-align: center; font-weight: 600;">${item.quantidade}</td>
                    <td style="padding: 8px 10px; text-align: right; white-space: nowrap;">${App.formatMoney(item.preco_unitario || 0)}</td>
                    <td style="padding: 8px 10px; text-align: right; font-weight: 700; color: #0284c7; white-space: nowrap;">${App.formatMoney(item.subtotal || 0)}</td>
                  </tr>
                `).join('')}
              </tbody>
              <tfoot>
                <tr style="background: #f8fafc; border-top: 2px solid #0284c7;">
                  <td colspan="${temFotoItem ? 6 : 5}" style="padding: 10px; font-weight: 700; color: #0f172a; text-align: right; font-size: 0.92rem;">Investimento Total:</td>
                  <td style="padding: 10px; font-weight: 800; color: #0284c7; text-align: right; font-size: 1.1rem; white-space: nowrap;">${App.formatMoney(p.investimento)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ` : ''}

      ${p.foto_anexo ? `
        <div class="prop-preview-section" style="margin-bottom: 18px;">
          <h3 style="color: #0f172a; font-size: 1rem; margin-bottom: 8px; border-left: 4px solid #0284c7; padding-left: 10px;">
            📷 Imagem / Arte de Referência
          </h3>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; text-align: center;">
            <img src="${p.foto_anexo}" alt="${App.escapeHtml(p.foto_nome || 'Arte de Referência')}"
                 onclick="PropostasModule.abrirFotoGeralPreview('${p.id}')"
                 title="Clique para ampliar"
                 style="max-width: 100%; max-height: 220px; width: auto; height: auto; object-fit: contain; border-radius: 6px; border: 1px solid #cbd5e1; cursor: pointer; display: block; margin: 0 auto;">
            ${p.foto_nome ? `<div style="font-size: 0.74rem; color: #64748b; margin-top: 6px;">${App.escapeHtml(p.foto_nome)}</div>` : ''}
          </div>
        </div>
      ` : ''}

      <div class="prop-preview-section" style="margin-bottom: 18px;">
        <h3 style="color: #0f172a; font-size: 1rem; margin-bottom: 6px; border-left: 4px solid #0284c7; padding-left: 10px;">3. Nosso Método & Padrão de Entrega</h3>
        <p style="color: #334155; font-size: 0.88rem; line-height: 1.5; white-space: pre-line; margin: 0;">${App.escapeHtml(p.metodo)}</p>
      </div>

      <div class="prop-preview-summary-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px;">
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 13px 15px; border-radius: 8px;">
          <div style="font-size: 0.74rem; font-weight: 700; color: #64748b; text-transform: uppercase;">Prazo de Produção</div>
          <div style="font-size: 0.95rem; font-weight: 600; color: #0f172a; margin-top: 3px;">⏱️ ${App.escapeHtml(p.prazo)}</div>
        </div>
        <div style="background: #f0f9ff; border: 1px solid #7dd3fc; padding: 13px 15px; border-radius: 8px; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
          <div style="font-size: 0.74rem; font-weight: 700; color: #0284c7; text-transform: uppercase;">Investimento Total</div>
          <div style="font-size: 1.3rem; font-weight: 800; color: #0369a1; margin-top: 2px;">${App.formatMoney(p.investimento)}</div>
        </div>
      </div>

      <div class="prop-preview-section" style="margin-bottom: 18px;">
        <h3 style="color: #0f172a; font-size: 1rem; margin-bottom: 6px; border-left: 4px solid #0284c7; padding-left: 10px;">4. Condições de Pagamento</h3>
        <p style="color: #334155; font-size: 0.88rem; line-height: 1.5; margin: 0;">${App.escapeHtml(p.condicoes)}</p>
        ${config.chavePix ? `<p style="margin-top: 8px; font-size: 0.84rem; color: #0369a1; background: #f0f9ff; padding: 7px 11px; border-radius: 6px; border: 1px solid #bae6fd;"><strong>Chave Pix:</strong> ${App.escapeHtml(config.chavePix)}</p>` : ''}
      </div>

      <div class="prop-preview-footer" style="margin-top: 22px; padding-top: 12px; border-top: 1px dashed #cbd5e1; text-align: center; color: #64748b; font-size: 0.78rem;">
        Seven Personalizados — Excelência, Precisão e Arte em Cada Detalhe.
      </div>
    `;
  },

  async ensureHtml2PdfLoaded() {
    if (typeof html2pdf !== 'undefined') return true;
    return new Promise((resolve) => {
      const existing = document.querySelector('script[src*="html2pdf"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(typeof html2pdf !== 'undefined'));
        existing.addEventListener('error', () => resolve(false));
        setTimeout(() => resolve(typeof html2pdf !== 'undefined'), 4000);
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
      s.onload = () => resolve(typeof html2pdf !== 'undefined');
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  },

  async gerarPdfPropostaFile(p) {
    const okLib = await this.ensureHtml2PdfLoaded();
    if (!okLib || typeof html2pdf === 'undefined') return null;

    const config = StorageService.getConfig();
    const clienteSlug = (p.cliente || 'Cliente')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'Cliente';
    const fileName = `Orcamento-Seven-${clienteSlug}.pdf`;

    // Backdrop escuro separado para não deslocar o documento da posição (0, 0)
    const backdrop = document.createElement('div');
    backdrop.style.cssText = 'position: fixed; inset: 0; z-index: 999998; background: rgba(7, 9, 14, 0.88); display: flex; align-items: center; justify-content: center;';
    backdrop.innerHTML = '<div style="background: #0284c7; color: #ffffff; font-weight: 700; font-size: 0.9rem; padding: 10px 20px; border-radius: 999px; box-shadow: 0 6px 24px rgba(0,0,0,0.45);">⏳ Gerando PDF do orçamento...</div>';

    // Documento ancorado exatamente em (0, 0) com largura fixa A4 (760px) para evitar qualquer corte/deslocamento
    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '0';
    wrapper.style.top = '0';
    wrapper.style.zIndex = '999997';
    wrapper.style.width = '760px';
    wrapper.style.maxWidth = '760px';
    wrapper.style.margin = '0';
    wrapper.style.background = '#ffffff';
    wrapper.style.color = '#0f172a';
    wrapper.style.padding = '18px 22px';
    wrapper.style.boxSizing = 'border-box';
    wrapper.style.fontFamily = "'Inter', Arial, sans-serif";
    wrapper.innerHTML = this.buildPropostaDocumentHtml(p, config);

    // Garante layout desktop limpo e sem rolagem horizontal no PDF
    wrapper.querySelectorAll('.prop-preview-header').forEach(el => {
      el.style.flexDirection = 'row';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'space-between';
    });
    wrapper.querySelectorAll('.prop-preview-contact').forEach(el => {
      el.style.textAlign = 'right';
      el.style.width = 'auto';
      el.style.borderTop = 'none';
      el.style.paddingTop = '0';
    });
    wrapper.querySelectorAll('.prop-preview-summary-grid').forEach(el => {
      el.style.gridTemplateColumns = '1fr 1fr';
    });
    wrapper.querySelectorAll('.prop-preview-table-wrap').forEach(el => {
      el.style.overflow = 'visible';
    });
    wrapper.querySelectorAll('table').forEach(el => {
      el.style.minWidth = '0';
      el.style.width = '100%';
    });

    document.body.appendChild(wrapper);
    document.body.appendChild(backdrop);

    try {
      // Aguarda todas as imagens (logomarca e fotos dos itens) carregarem completamente
      const imgs = Array.from(wrapper.querySelectorAll('img'));
      await Promise.all(imgs.map(img => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise(res => {
          img.onload = res;
          img.onerror = res;
          setTimeout(res, 2500);
        });
      }));
      await new Promise(res => requestAnimationFrame(() => setTimeout(res, 100)));

      // Captura o documento inteiro a partir de (0, 0) sem deslocamento horizontal
      const canvas = await html2pdf().set({
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          x: 0,
          y: 0,
          scrollX: 0,
          scrollY: 0,
          width: 760,
          height: wrapper.scrollHeight,
          windowWidth: 760
        }
      }).from(wrapper).toCanvas().get('canvas');

      // Monta PDF A4 em página ÚNICA (escala proporcional para nunca gerar página 2 em branco)
      const emptyDiv = document.createElement('div');
      emptyDiv.style.width = '1px';
      emptyDiv.style.height = '1px';
      const pdf = await html2pdf().set({
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      }).from(emptyDiv).toPdf().get('pdf');

      const pageW = 210;
      const pageH = 297;
      const margin = 8;
      const maxW = pageW - (margin * 2);
      const maxH = pageH - (margin * 2);

      let imgW = maxW;
      let imgH = (canvas.height * imgW) / canvas.width;
      if (imgH > maxH) {
        const ratio = maxH / imgH;
        imgH = maxH;
        imgW = imgW * ratio;
      }
      const offsetX = (pageW - imgW) / 2;
      const imgData = canvas.toDataURL('image/jpeg', 0.96);

      pdf.addImage(imgData, 'JPEG', offsetX, margin, imgW, imgH);
      const blob = pdf.output('blob');
      const file = new File([blob], fileName, { type: 'application/pdf' });
      return { file, blob, fileName };
    } finally {
      if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }
  },

  abrirFotoItemPreview(propostaId, itemIdx) {
    const p = (StorageService.get('propostas') || []).find(item => item.id === propostaId);
    const it = p?.itens?.[itemIdx];
    if (!it || !it.foto_anexo) return;
    App.openImageLightbox(it.foto_anexo, it.produto_nome || `Item #${itemIdx + 1}`, it.foto_nome || `orcamento-item-${itemIdx + 1}.jpg`);
  },

  abrirFotoGeralPreview(propostaId) {
    const p = (StorageService.get('propostas') || []).find(item => item.id === propostaId);
    if (!p || !p.foto_anexo) return;
    App.openImageLightbox(p.foto_anexo, p.cliente ? `Orçamento — ${p.cliente}` : 'Arte de Referência', p.foto_nome || 'arte-orcamento.jpg');
  },

  deleteProposta(id) {
    if (confirm('Deseja excluir este orçamento?')) {
      const p = (StorageService.get('propostas') || []).find(item => item.id === id);
      if (p && p.itens && typeof EncomendasModule !== 'undefined' && EncomendasModule.estornarFilamentosItens) {
        EncomendasModule.estornarFilamentosItens(p.itens);
      }
      StorageService.delete('propostas', id);
      App.toast('Orçamento excluído.', 'info');
      this.renderList();
    }
  },

  imprimirPropostaAtual() {
    window.print();
  },

  async enviarWhatsApp(id) {
    const p = StorageService.get('propostas').find(item => item.id === id);
    if (!p) {
      App.toast('Orçamento não localizado.', 'error');
      return;
    }

    const config = StorageService.getConfig();
    const nomeEmpresa = config.nomeEmpresa || 'Seven Personalizados';

    // Mensagem curta para acompanhar o PDF (sem textão)
    const msgCurta = `Olá, *${p.cliente}*! Tudo bem?\nAqui é da *${nomeEmpresa}*.\n\nSegue em anexo o PDF do seu orçamento comercial.\nQualquer dúvida ou ajuste na arte, estamos à disposição!`;

    App.toast('Gerando PDF do orçamento...', 'info');

    let pdfResult = null;
    try {
      pdfResult = await this.gerarPdfPropostaFile(p);
    } catch (err) {
      console.error('Erro ao gerar PDF do orçamento:', err);
    }

    // 1. No celular (iPhone / Android): compartilha o arquivo PDF diretamente via menu nativo (anexa direto no WhatsApp!)
    if (pdfResult && navigator.canShare && navigator.canShare({ files: [pdfResult.file] })) {
      try {
        await navigator.share({
          files: [pdfResult.file],
          title: `Orçamento - ${p.cliente}`,
          text: msgCurta
        });
        App.toast('PDF do orçamento pronto para envio no WhatsApp!', 'success');
        return;
      } catch (shareErr) {
        if (shareErr && shareErr.name === 'AbortError') {
          return;
        }
      }
    }

    // 2. No computador (ou navegador sem compartilhamento de arquivo): baixa o PDF automaticamente e abre o WhatsApp do cliente com a mensagem curta
    if (pdfResult) {
      const urlBlob = URL.createObjectURL(pdfResult.blob);
      const a = document.createElement('a');
      a.href = urlBlob;
      a.download = pdfResult.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(urlBlob), 4000);
    }

    let tel = (p.telefone || '').trim();
    if (!tel) {
      tel = prompt(`Informe o WhatsApp de ${p.cliente} com DDD (apenas números):`, '');
      if (!tel || !tel.trim()) {
        App.toast('PDF baixado! Informe o telefone para abrir o WhatsApp direto.', 'info');
        return;
      }
      p.telefone = tel.trim();
      StorageService.update('propostas', p.id, { telefone: p.telefone });
      this.renderList();
    }

    let foneLimpo = tel.replace(/\D/g, '');
    if (foneLimpo.length === 10 || foneLimpo.length === 11) {
      foneLimpo = '55' + foneLimpo;
    }

    const url = `https://api.whatsapp.com/send?phone=${foneLimpo}&text=${encodeURIComponent(msgCurta)}`;
    window.open(url, '_blank');
    App.toast(
      pdfResult
        ? `PDF "${pdfResult.fileName}" baixado! Basta arrastar ou anexar na conversa aberta do WhatsApp.`
        : `Abrindo WhatsApp para ${p.cliente}...`,
      'success'
    );
  }
};
