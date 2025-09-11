// Dados globais - agora gerenciados pelo banco de dados
let jogadores = [];
let jogos = [];
let resultados = [];
let categorias = [];

// Função para sincronizar dados do banco
async function sincronizarDados() {
    try {
        jogadores = await db.getJogadores();
        jogos = await db.getJogos();
        const categoriasDb = await db.getCategorias();
        categorias = categoriasDb.map(cat => cat.nome);
        
        // Migrar categorias padrão se não existirem
        if (categorias.length === 0) {
            const categoriasDefault = ['A-Masculino', 'A-Feminino', 'B-Masculino', 'B-Feminino'];
            for (const nome of categoriasDefault) {
                await db.addCategoria({ nome });
            }
            // Recarregar categorias do banco após adicionar as padrão
            const categoriasAtualizadas = await db.getCategorias();
            categorias = categoriasAtualizadas.map(cat => cat.nome);
        }
        
        // Extrair resultados dos jogos finalizados
        resultados = jogos.filter(jogo => jogo.status === 'finalizado').map(jogo => ({
            id: jogo.id,
            jogador1: jogo.jogador1,
            jogador2: jogo.jogador2,
            categoria: jogo.categoria,
            data: jogo.data_fim ? jogo.data_fim.split('T')[0] : (jogo.dataFim ? jogo.dataFim.split('T')[0] : ''),
            resultado: jogo.resultado
        }));
    } catch (error) {
        console.error('Erro ao sincronizar dados:', error);
    }
}

// Funções para formatação de data
function formatarDataParaExibicao(dataISO) {
    if (!dataISO) return '';
    const data = new Date(dataISO + 'T00:00:00');
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();
    return `${dia}-${mes}-${ano}`;
}

function converterDataParaISO(dataFormatada) {
    if (!dataFormatada) return '';
    // Se já está no formato ISO (YYYY-MM-DD), retorna como está
    if (dataFormatada.match(/^\d{4}-\d{2}-\d{2}$/)) {
        return dataFormatada;
    }
    // Se está no formato DD-MM-YYYY, converte para ISO
    if (dataFormatada.match(/^\d{2}-\d{2}-\d{4}$/)) {
        const [dia, mes, ano] = dataFormatada.split('-');
        return `${ano}-${mes}-${dia}`;
    }
    return dataFormatada;
}

// Carregar dados do banco ao iniciar
window.addEventListener('DOMContentLoaded', async function() {
    await sincronizarDados();
    atualizarListaJogadores();
    atualizarSelectCategoriaJogador();
    atualizarFiltroCategoria();
    atualizarFiltroCategoriaResultados();
    atualizarFiltroCategoriaClassificacao();
    atualizarTabelaJogos();
    atualizarJogosPendentes();
    atualizarClassificacao();
    atualizarListaCategorias();
});

// Função para alternar entre abas
function showTab(tabName) {
    // Esconder todas as abas
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(tab => tab.classList.remove('active'));
    
    // Remover classe active de todos os botões
    const tabButtons = document.querySelectorAll('.tab-button');
    tabButtons.forEach(button => button.classList.remove('active'));
    
    // Mostrar aba selecionada
    document.getElementById(tabName).classList.add('active');
    
    // Adicionar classe active ao botão correspondente
    event.target.classList.add('active');
    
    // Atualizar conteúdo específico da aba
    if (tabName === 'tabela-jogos') {
        atualizarTabelaJogos();
    } else if (tabName === 'resultados') {
        atualizarFiltroCategoriaResultados();
        atualizarJogosPendentes();
    } else if (tabName === 'classificacao') {
        atualizarFiltroCategoriaClassificacao();
        atualizarClassificacao();
    } else if (tabName === 'configuracao') {
        atualizarListaCategorias();
    }
}

// Cadastro de jogadores
document.getElementById('form-jogador').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const nome = document.getElementById('nome-jogador').value.trim();
    const categoria = document.getElementById('categoria').value;
    
    if (nome && categoria) {
        // Verificar se jogador já existe na mesma categoria
        const jogadorExiste = jogadores.some(j => 
            j.nome.toLowerCase() === nome.toLowerCase() && j.categoria === categoria
        );
        
        if (jogadorExiste) {
            alert('Jogador já cadastrado nesta categoria!');
            return;
        }
        
        // Adicionar jogador ao banco de dados
        const novoJogador = await db.addJogador({
            nome: nome,
            categoria: categoria
        });
        
        if (novoJogador) {
            await sincronizarDados();
            atualizarListaJogadores();
            atualizarFiltroCategoria();
            
            // Limpar formulário
            document.getElementById('nome-jogador').value = '';
            document.getElementById('categoria').value = '';
            
            alert('Jogador cadastrado com sucesso!');
        } else {
            alert('Erro ao cadastrar jogador!');
        }
    }
});

// Atualizar lista de jogadores
function atualizarListaJogadores() {
    const container = document.getElementById('lista-jogadores');
    const btnGerar = document.getElementById('gerar-tabela');
    
    if (jogadores.length === 0) {
        container.innerHTML = '<p>Nenhum jogador cadastrado.</p>';
        btnGerar.style.display = 'none';
        return;
    }
    
    // Agrupar jogadores por categoria
    const jogadoresPorCategoria = {};
    jogadores.forEach(jogador => {
        if (!jogadoresPorCategoria[jogador.categoria]) {
            jogadoresPorCategoria[jogador.categoria] = [];
        }
        jogadoresPorCategoria[jogador.categoria].push(jogador);
    });
    
    let html = '';
    Object.keys(jogadoresPorCategoria).forEach(categoria => {
        html += `<h4>${categoria} (${jogadoresPorCategoria[categoria].length} jogadores)</h4>`;
        jogadoresPorCategoria[categoria].forEach(jogador => {
            html += `
                <div class="jogador-item">
                    <div class="jogador-info">
                        <div class="jogador-nome">${jogador.nome}</div>
                        <div class="jogador-categoria">${jogador.categoria}</div>
                    </div>
                    <button class="btn-remover" onclick="removerJogador('${jogador.id}')">
                        Remover
                    </button>
                </div>
            `;
        });
    });
    
    container.innerHTML = html;
    
    // Mostrar botão de gerar tabela se houver jogadores suficientes
    const temJogadoresSuficientes = Object.values(jogadoresPorCategoria)
        .some(categoria => categoria.length >= 2);
    btnGerar.style.display = temJogadoresSuficientes ? 'block' : 'none';
}

// Remover jogador
async function removerJogador(id) {
    if (confirm('Tem certeza que deseja remover este jogador?')) {
        try {
            // Buscar dados atualizados do banco
            const jogadoresDB = await db.getJogadores();
            const jogosDB = await db.getJogos();
            
            // Verificar se o jogador existe
            const jogador = jogadoresDB.find(j => j.id === id);
            if (!jogador) {
                alert('Jogador não encontrado!');
                return;
            }
            
            const temJogos = jogosDB.some(jogo => 
                jogo.jogador1 === jogador.nome || 
                jogo.jogador2 === jogador.nome
            );
            
            if (temJogos) {
                if (!confirm('Este jogador possui jogos cadastrados. Remover mesmo assim? (Os jogos serão mantidos)')) {
                    return;
                }
            }
            
            // Remover jogador do banco de dados
            const sucesso = await db.removeJogador(id);
            if (sucesso) {
                await sincronizarDados();
                atualizarListaJogadores();
                atualizarFiltroCategoria();
                atualizarTabelaJogos();
                atualizarJogosPendentes();
                atualizarClassificacao();
                alert('Jogador removido com sucesso!');
            } else {
                alert('Erro ao remover jogador!');
            }
        } catch (error) {
            console.error('Erro ao remover jogador:', error);
            alert('Erro ao remover jogador!');
        }
    }
}

// Gerar tabela de jogos
async function gerarTabelaJogos() {
    if (confirm('Isso irá gerar novos jogos para os jogadores cadastrados. Continuar?')) {
        try {
            // Obter dados do banco
            const jogadoresDB = await db.getJogadores();
            const jogosDB = await db.getJogos();
        
        // Obter IDs dos jogadores que já têm jogos
        const jogadoresComJogos = new Set();
        jogosDB.forEach(jogo => {
            jogadoresComJogos.add(jogo.jogador1Id);
            jogadoresComJogos.add(jogo.jogador2Id);
        });
        
        // Agrupar jogadores por categoria
        const jogadoresPorCategoria = {};
        jogadoresDB.forEach(jogador => {
            if (!jogadoresPorCategoria[jogador.categoria]) {
                jogadoresPorCategoria[jogador.categoria] = [];
            }
            jogadoresPorCategoria[jogador.categoria].push(jogador);
        });
        
        let novosJogos = 0;
        
        // Gerar jogos para cada categoria
        for (const categoria of Object.keys(jogadoresPorCategoria)) {
            const jogadoresCategoria = jogadoresPorCategoria[categoria];
            
            if (jogadoresCategoria.length >= 2) {
                // Gerar confrontos apenas para novos jogadores ou confrontos que não existem
                for (let i = 0; i < jogadoresCategoria.length; i++) {
                    for (let j = i + 1; j < jogadoresCategoria.length; j++) {
                        const jogador1Id = jogadoresCategoria[i].id;
                        const jogador2Id = jogadoresCategoria[j].id;
                        
                        // Verificar se este confronto já existe
                        const jogoExiste = jogosDB.some(jogo => 
                            (jogo.jogador1Id === jogador1Id && jogo.jogador2Id === jogador2Id) ||
                            (jogo.jogador1Id === jogador2Id && jogo.jogador2Id === jogador1Id)
                        );
                        
                        if (!jogoExiste) {
                            const novoJogo = {
                                categoria: categoria,
                                jogador1Id: jogador1Id,
                                jogador2Id: jogador2Id,
                                jogador1Nome: jogadoresCategoria[i].nome,
                                jogador2Nome: jogadoresCategoria[j].nome,
                                data: '',
                                status: 'pendente'
                            };
                            
                            const sucesso = await db.addJogo(novoJogo);
                            if (sucesso) {
                                novosJogos++;
                            }
                        }
                    }
                }
            }
        }
        
            await sincronizarDados();
            atualizarTabelaJogos();
            atualizarJogosPendentes();
            
            if (novosJogos > 0) {
                 const totalJogos = await db.getJogos();
                 alert(`${novosJogos} novos jogos criados! Total de ${totalJogos.length} jogos no sistema.`);
             } else {
                 alert('Nenhum novo jogo foi criado. Todos os confrontos já existem.');
             }
             
             showTab('tabela-jogos');
         } catch (error) {
             console.error('Erro ao gerar tabela de jogos:', error);
             alert('Erro ao gerar jogos!');
         }
     }
}

// Atualizar filtro de categoria
// Função para limpar jogos órfãos (jogos de jogadores que não existem mais)
async function limparJogosOrfaos() {
    try {
        const jogadores = await db.getJogadores();
        const jogos = await db.getJogos();
        const jogadoresIds = new Set(jogadores.map(j => j.id));
        
        const jogosOrfaos = jogos.filter(jogo => 
            !jogadoresIds.has(jogo.jogador1Id) || !jogadoresIds.has(jogo.jogador2Id)
        );
        
        for (const jogo of jogosOrfaos) {
            console.log('Removendo jogo órfão:', jogo);
            await db.removeJogo(jogo.id);
        }
        
        if (jogosOrfaos.length > 0) {
            await sincronizarDados();
        }
    } catch (error) {
        console.error('Erro ao limpar jogos órfãos:', error);
    }
}

function atualizarFiltroCategoria() {
    const select = document.getElementById('filtro-cat');
    
    let html = '<option value="">Todas as categorias</option>';
    categorias.forEach(categoria => {
        html += `<option value="${categoria}">${categoria}</option>`;
    });
    
    select.innerHTML = html;
}

// Filtrar jogos por categoria, data e status
function filtrarJogos() {
    // Simplesmente chama atualizarTabelaJogos que já implementa todos os filtros
    atualizarTabelaJogos();
}

function limparFiltroData() {
    document.getElementById('filtro-data').value = '';
    filtrarJogos();
}

// Atualizar tabela de jogos
async function atualizarTabelaJogos() {
    try {
        const container = document.getElementById('jogos-container');
        const filtroCategoria = document.getElementById('filtro-cat').value;
        const filtroData = document.getElementById('filtro-data').value;
        const filtroStatus = document.getElementById('filtro-status').value;
        
        // Limpar jogos órfãos antes de exibir
        await limparJogosOrfaos();
        
        let jogosFiltrados = await db.getJogos();
    
    // Filtrar por categoria
    if (filtroCategoria) {
        jogosFiltrados = jogosFiltrados.filter(jogo => jogo.categoria === filtroCategoria);
    }
    
    // Filtrar por data
    if (filtroData) {
        jogosFiltrados = jogosFiltrados.filter(jogo => jogo.data === filtroData);
    }
    
    // Filtrar por status
    if (filtroStatus) {
        jogosFiltrados = jogosFiltrados.filter(jogo => {
            const resultado = db.getResultados().find(r => r.jogoId === jogo.id);
            const status = resultado ? 'finalizado' : 'pendente';
            return status === filtroStatus;
        });
    }
    
    if (jogosFiltrados.length === 0) {
        container.innerHTML = '<p>Nenhum jogo encontrado. Gere a tabela de jogos primeiro.</p>';
        return;
    }
    
    // Agrupar jogos por categoria
    const jogosPorCategoria = {};
    jogosFiltrados.forEach(jogo => {
        if (!jogosPorCategoria[jogo.categoria]) {
            jogosPorCategoria[jogo.categoria] = [];
        }
        jogosPorCategoria[jogo.categoria].push(jogo);
    });
    
    let html = '';
    
    // Ordenar categorias: categorias com jogos pendentes primeiro
    const categoriasOrdenadas = Object.keys(jogosPorCategoria).sort((catA, catB) => {
        const jogosA = jogosPorCategoria[catA];
        const jogosB = jogosPorCategoria[catB];
        
        const temPendentesA = jogosA.some(jogo => !db.getResultados().find(r => r.jogoId === jogo.id));
        const temPendentesB = jogosB.some(jogo => !db.getResultados().find(r => r.jogoId === jogo.id));
        
        // Categorias com pendentes primeiro
        if (temPendentesA && !temPendentesB) return -1;
        if (!temPendentesA && temPendentesB) return 1;
        return 0;
    });
    
    categoriasOrdenadas.forEach(categoria => {
        html += `<h3>${categoria}</h3>`;
        
        // Ordenar jogos: pendentes primeiro, depois finalizados
        const jogosOrdenados = jogosPorCategoria[categoria].sort((a, b) => {
            const resultadoA = db.getResultados().find(r => r.jogoId === a.id);
            const resultadoB = db.getResultados().find(r => r.jogoId === b.id);
            const statusA = resultadoA ? 'finalizado' : 'pendente';
            const statusB = resultadoB ? 'finalizado' : 'pendente';
            
            // Pendentes primeiro (pendente = 0, finalizado = 1)
            if (statusA === 'pendente' && statusB === 'finalizado') return -1;
            if (statusA === 'finalizado' && statusB === 'pendente') return 1;
            return 0;
        });
        
        jogosOrdenados.forEach(jogo => {
            const resultado = db.getResultados().find(r => r.jogoId === jogo.id);
            const statusClass = resultado ? 'status-finalizado' : 'status-pendente';
            const statusText = resultado ? 'Finalizado' : 'Pendente';
            
            html += `
                <div class="jogo-item">
                    <div class="jogo-header">
                        <span class="jogo-categoria ${statusClass}">${statusText}</span>
                        <span class="jogo-data">
                            Data: ${formatarDataParaExibicao(jogo.data) || 'Não definida'}
                            <input type="date" class="data-input" 
                                   value="${jogo.data || ''}" 
                                   onclick="console.log('Campo de data clicado para jogo:', ${jogo.id})" 
                                   onchange="atualizarDataJogo(${jogo.id}, this.value)" 
                                   onfocus="console.log('Campo de data focado para jogo:', ${jogo.id})">
                        </span>
                    </div>
                    <div class="jogo-confronto">
                        ${jogo.jogador1Nome} <span class="vs">VS</span> ${jogo.jogador2Nome}
                    </div>
                    ${resultado ? `
                        <div class="jogo-resultado">
                            <strong>Resultado: ${resultado.setsJogador1 || 0} x ${resultado.setsJogador2 || 0} (sets)</strong>
                            <br>
                            ${resultado.sets ? resultado.sets.map(set => 
                                `Set ${set.set}: ${set.placar1} x ${set.placar2}`
                            ).join(' | ') : `Pontos: ${resultado.placar1} x ${resultado.placar2}`}
                            <br>
                            <strong>Vencedor: ${resultado.vencedorNome}</strong>
                        </div>
                    ` : ''}
                </div>
            `;
        });
    });
    
    container.innerHTML = html;
    } catch (error) {
        console.error('Erro ao atualizar tabela de jogos:', error);
    }
}

// Atualizar data do jogo
async function atualizarDataJogo(jogoId, novaData) {
    try {
        console.log('Atualizando data do jogo:', jogoId, 'para:', novaData);
        const jogosDB = await db.getJogos();
        const jogo = jogosDB.find(j => j.id == jogoId); // Usando == para comparação mais flexível
        if (jogo) {
            const sucesso = await db.updateJogo(jogo.id, { ...jogo, data: novaData });
            if (sucesso) {
                await sincronizarDados();
                console.log('Data atualizada com sucesso!');
                // Atualizar a tabela para refletir a mudança
                atualizarTabelaJogos();
                // Atualizar também a aba de resultados para sincronizar a data
                atualizarJogosPendentes();
            } else {
                console.error('Erro ao atualizar data do jogo');
            }
        } else {
            console.error('Jogo não encontrado com ID:', jogoId);
        }
    } catch (error) {
        console.error('Erro ao atualizar data do jogo:', error);
    }
}

// Atualizar filtro de categoria para resultados
function atualizarFiltroCategoriaResultados() {
    const select = document.getElementById('filtro-cat-resultados');
    
    let html = '<option value="">Todas as categorias</option>';
    categorias.forEach(categoria => {
        html += `<option value="${categoria}">${categoria}</option>`;
    });
    
    select.innerHTML = html;
}

// Filtrar resultados por categoria
function filtrarResultados() {
    atualizarJogosPendentes();
}

// Limpar filtro de data dos resultados
function limparFiltroDataResultados() {
    document.getElementById('filtro-data-resultados').value = '';
    filtrarResultados();
}

// Limpar filtro de nome dos resultados
function limparFiltroNomeResultados() {
    document.getElementById('filtro-nome-resultados').value = '';
    filtrarResultados();
}

// Atualizar jogos pendentes para registro de resultados
async function atualizarJogosPendentes() {
    try {
        const container = document.getElementById('resultados-container');
        const filtroCategoria = document.getElementById('filtro-cat-resultados')?.value || '';
        const filtroData = document.getElementById('filtro-data-resultados')?.value || '';
        const filtroNome = document.getElementById('filtro-nome-resultados')?.value.toLowerCase() || '';
        
        // Limpar jogos órfãos antes de exibir
        await limparJogosOrfaos();
        
        const jogosDB = await db.getJogos();
        const resultadosDB = await db.getResultados();
        
        let jogosPendentes = jogosDB.filter(jogo => 
            !resultadosDB.some(r => r.jogoId === jogo.id)
        );
        
        let jogosFinalizados = resultadosDB.slice();
    
    // Filtrar por categoria se selecionada
    if (filtroCategoria) {
        jogosPendentes = jogosPendentes.filter(jogo => jogo.categoria === filtroCategoria);
        jogosFinalizados = jogosFinalizados.filter(resultado => resultado.categoria === filtroCategoria);
    }
    
    // Filtrar por data se selecionada
    if (filtroData) {
        jogosPendentes = jogosPendentes.filter(jogo => jogo.data === filtroData);
        jogosFinalizados = jogosFinalizados.filter(resultado => resultado.data === filtroData);
    }
    
    // Filtrar por nome se digitado
    if (filtroNome) {
        jogosPendentes = jogosPendentes.filter(jogo => 
            jogo.jogador1Nome.toLowerCase().includes(filtroNome) || 
            jogo.jogador2Nome.toLowerCase().includes(filtroNome)
        );
        jogosFinalizados = jogosFinalizados.filter(resultado => 
            resultado.jogador1Nome.toLowerCase().includes(filtroNome) || 
            resultado.jogador2Nome.toLowerCase().includes(filtroNome)
        );
    }
    
    let html = '';
    
    // Seção de jogos pendentes
    if (jogosPendentes.length === 0) {
        let mensagem = 'Todos os jogos foram finalizados!';
        if (filtroCategoria && filtroData) {
            mensagem = `Nenhum jogo pendente encontrado para a categoria "${filtroCategoria}" na data ${formatarDataParaExibicao(filtroData)}.`;
        } else if (filtroCategoria) {
            mensagem = `Nenhum jogo pendente encontrado para a categoria "${filtroCategoria}".`;
        } else if (filtroData) {
            mensagem = `Nenhum jogo pendente encontrado para a data ${formatarDataParaExibicao(filtroData)}.`;
        }
        html += `<h3>Jogos Pendentes de Resultado</h3><p>${mensagem}</p>`;
    } else {
        html += '<h3>Jogos Pendentes de Resultado</h3>';
        jogosPendentes.forEach(jogo => {
            html += `
                <div class="jogo-item">
                    <div class="jogo-header">
                        <span class="jogo-categoria">${jogo.categoria}</span>
                        <span class="jogo-data">${formatarDataParaExibicao(jogo.data) || 'Data não definida'}</span>
                    </div>
                    <div class="jogo-confronto">
                        ${jogo.jogador1Nome} <span class="vs">VS</span> ${jogo.jogador2Nome}
                    </div>
                    <div class="jogo-resultado">
                        <div class="sets-container">
                            <div class="sets-row">
                                <div class="set-registro">
                                    <label>1º Set:</label>
                                    <input type="number" class="placar-input" 
                                           placeholder="${jogo.jogador1Nome}" 
                                           id="set1-j1-${jogo.id}" min="0"
                                           onclick="console.log('Campo set1-j1 clicado para jogo:', ${jogo.id})"
                                           onfocus="console.log('Campo set1-j1 focado para jogo:', ${jogo.id})"
                                           oninput="console.log('Valor inserido no set1-j1:', this.value)">
                                    <span>X</span>
                                    <input type="number" class="placar-input" 
                                           placeholder="${jogo.jogador2Nome}" 
                                           id="set1-j2-${jogo.id}" min="0">
                                </div>
                                
                                <div class="set-registro">
                                    <label>2º Set:</label>
                                    <input type="number" class="placar-input" 
                                           placeholder="${jogo.jogador1Nome}" 
                                           id="set2-j1-${jogo.id}" min="0">
                                    <span>X</span>
                                    <input type="number" class="placar-input" 
                                           placeholder="${jogo.jogador2Nome}" 
                                           id="set2-j2-${jogo.id}" min="0">
                                </div>
                                
                                <div class="set-registro">
                                    <label>3º Set:</label>
                                    <input type="number" class="placar-input" 
                                           placeholder="${jogo.jogador1Nome}" 
                                           id="set3-j1-${jogo.id}" min="0">
                                    <span>X</span>
                                    <input type="number" class="placar-input" 
                                           placeholder="${jogo.jogador2Nome}" 
                                           id="set3-j2-${jogo.id}" min="0">
                                </div>
                            </div>
                        </div>
                        
                        <button onclick="registrarResultado(${jogo.id})">
                            Registrar Resultado
                        </button>
                    </div>
                </div>
            `;
        });
    }
    
    // Seção de jogos finalizados
    if (jogosFinalizados.length > 0) {
        html += '<div class="separador-secao"></div>';
        html += '<h3>Jogos Finalizados</h3>';
        
        jogosFinalizados.forEach(resultado => {
            const placarSets = resultado.sets.map(set => 
                `${set.placar1}-${set.placar2}`
            ).join(', ');
            
            const resultadoFinal = `${resultado.setsJogador1}-${resultado.setsJogador2}`;
            
            html += `
                <div class="jogo-item jogo-finalizado">
                    <div class="jogo-header">
                        <span class="jogo-categoria">${resultado.categoria}</span>
                        <span class="jogo-data">${formatarDataParaExibicao(resultado.data) || 'Data não definida'}</span>
                        <span class="status-finalizado">FINALIZADO</span>
                    </div>
                    <div class="jogo-confronto">
                        ${resultado.jogador1Nome} <span class="vs">VS</span> ${resultado.jogador2Nome}
                    </div>
                    <div class="resultado-final">
                        <div class="placar-final">
                            <strong>Resultado: ${resultadoFinal}</strong>
                            <div class="sets-detalhes">Sets: ${placarSets}</div>
                            <div class="vencedor">Vencedor: ${resultado.vencedorNome}</div>
                        </div>
                        <button class="btn-editar" onclick="editarResultado(${resultado.id})">
                            Atualizar Resultado
                        </button>
                    </div>
                </div>
            `;
        });
    }
    
    container.innerHTML = html;
    } catch (error) {
        console.error('Erro ao atualizar jogos pendentes:', error);
    }
}

// Registrar resultado do jogo
async function registrarResultado(jogoId) {
    // Coletar dados dos sets
    const set1J1Input = document.getElementById(`set1-j1-${jogoId}`).value;
    const set1J2Input = document.getElementById(`set1-j2-${jogoId}`).value;
    const set2J1Input = document.getElementById(`set2-j1-${jogoId}`).value;
    const set2J2Input = document.getElementById(`set2-j2-${jogoId}`).value;
    const set3J1Input = document.getElementById(`set3-j1-${jogoId}`).value;
    const set3J2Input = document.getElementById(`set3-j2-${jogoId}`).value;
    
    const set1J1 = set1J1Input === '' ? null : parseInt(set1J1Input);
    const set1J2 = set1J2Input === '' ? null : parseInt(set1J2Input);
    const set2J1 = set2J1Input === '' ? null : parseInt(set2J1Input);
    const set2J2 = set2J2Input === '' ? null : parseInt(set2J2Input);
    const set3J1 = set3J1Input === '' ? null : parseInt(set3J1Input);
    const set3J2 = set3J2Input === '' ? null : parseInt(set3J2Input);
    
    // Validar se pelo menos os 2 primeiros sets foram preenchidos
    if (set1J1 === null || set1J2 === null) {
        alert('Por favor, preencha o placar completo do 1º set!');
        return;
    }
    
    if (set2J1 === null || set2J2 === null) {
        alert('Por favor, preencha o placar completo do 2º set!');
        return;
    }
    
    // Validar sets individuais (não pode haver empate)
    if (set1J1 === set1J2) {
        alert('Não pode haver empate no 1º set!');
        return;
    }
    
    if (set2J1 === set2J2) {
        alert('Não pode haver empate no 2º set!');
        return;
    }
    
    // Validar 3º set se preenchido
    if ((set3J1 !== null || set3J2 !== null)) {
        if (set3J1 === null || set3J2 === null) {
            alert('Se preencher o 3º set, deve preencher o placar completo!');
            return;
        }
        if (set3J1 === set3J2) {
            alert('Não pode haver empate no 3º set!');
            return;
        }
    }
    
    // Calcular vencedores de cada set
    const sets = [];
    let setsJogador1 = 0;
    let setsJogador2 = 0;
    
    // Set 1 (sempre presente)
    const vencedorSet1 = set1J1 > set1J2 ? 1 : 2;
    sets.push({ set: 1, placar1: set1J1, placar2: set1J2, vencedor: vencedorSet1 });
    if (vencedorSet1 === 1) setsJogador1++;
    else setsJogador2++;
    
    // Set 2 (sempre presente)
    const vencedorSet2 = set2J1 > set2J2 ? 1 : 2;
    sets.push({ set: 2, placar1: set2J1, placar2: set2J2, vencedor: vencedorSet2 });
    if (vencedorSet2 === 1) setsJogador1++;
    else setsJogador2++;
    
    // Set 3 (apenas se preenchido)
    if (set3J1 !== null && set3J2 !== null) {
        const vencedorSet3 = set3J1 > set3J2 ? 1 : 2;
        sets.push({ set: 3, placar1: set3J1, placar2: set3J2, vencedor: vencedorSet3 });
        if (vencedorSet3 === 1) setsJogador1++;
        else setsJogador2++;
    }
    
    // Validar lógica do jogo (melhor de 3)
    if (setsJogador1 === setsJogador2) {
        alert('Um jogador deve vencer pelo menos 2 sets! Verifique os placares.');
        return;
    }
    
    // Se alguém já ganhou 2 sets, não deveria ter 3º set
    if ((setsJogador1 === 2 || setsJogador2 === 2) && sets.length === 3) {
        if (setsJogador1 === 2 && setsJogador2 === 1) {
            // OK - jogador 1 ganhou 2-1
        } else if (setsJogador2 === 2 && setsJogador1 === 1) {
            // OK - jogador 2 ganhou 2-1
        } else {
            alert('Lógica incorreta: se um jogador já ganhou 2 sets, o jogo deveria ter terminado!');
            return;
        }
    }
    
    // Se ninguém ganhou 2 sets ainda, deve ter 3º set
    if (setsJogador1 === 1 && setsJogador2 === 1 && sets.length < 3) {
        alert('Como cada jogador ganhou 1 set, é necessário jogar o 3º set!');
        return;
    }
    
    try {
        const jogosDB = await db.getJogos();
        const jogo = jogosDB.find(j => j.id === jogoId);
        if (!jogo) return;
    
    const vencedorId = setsJogador1 > setsJogador2 ? jogo.jogador1Id : jogo.jogador2Id;
    const vencedorNome = setsJogador1 > setsJogador2 ? jogo.jogador1Nome : jogo.jogador2Nome;
    const perdedorId = setsJogador1 > setsJogador2 ? jogo.jogador2Id : jogo.jogador1Id;
    
    // Calcular pontos totais
    const totalPontosJ1 = set1J1 + set2J1 + (set3J1 !== null ? set3J1 : 0);
    const totalPontosJ2 = set1J2 + set2J2 + (set3J2 !== null ? set3J2 : 0);
    
    const novoResultado = {
        jogoId: jogoId,
        categoria: jogo.categoria,
        jogador1Id: jogo.jogador1Id,
        jogador2Id: jogo.jogador2Id,
        jogador1Nome: jogo.jogador1Nome,
        jogador2Nome: jogo.jogador2Nome,
        sets: sets,
        setsJogador1: setsJogador1,
        setsJogador2: setsJogador2,
        placar1: totalPontosJ1, // Total de pontos para compatibilidade
        placar2: totalPontosJ2, // Total de pontos para compatibilidade
        vencedorId: vencedorId,
        vencedorNome: vencedorNome,
        perdedorId: perdedorId,
        data: jogo.data || new Date().toISOString().split('T')[0]
    };
    
        const sucesso = await db.addResultado(novoResultado);
        if (sucesso) {
            await sincronizarDados();
        } else {
            alert('Erro ao salvar resultado!');
            return;
        }
        
        atualizarJogosPendentes();
        atualizarTabelaJogos();
        atualizarClassificacao();
        
        alert(`Resultado registrado com sucesso!\nVencedor: ${vencedorNome} (${setsJogador1 > setsJogador2 ? setsJogador1 : setsJogador2}-${setsJogador1 > setsJogador2 ? setsJogador2 : setsJogador1})`);
    } catch (error) {
        console.error('Erro ao registrar resultado:', error);
        alert('Erro ao registrar resultado!');
    }
}

// Função para editar resultado existente
function editarResultado(resultadoId) {
    const resultado = db.getResultados().find(r => r.id === resultadoId);
    if (!resultado) {
        alert('Resultado não encontrado!');
        return;
    }
    
    // Criar modal de edição
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Editar Resultado</h3>
                <button class="modal-close" onclick="fecharModalEdicao()">&times;</button>
            </div>
            <div class="modal-body">
                <div class="jogo-info">
                    <div class="jogo-confronto">
                        ${resultado.jogador1Nome} <span class="vs">VS</span> ${resultado.jogador2Nome}
                    </div>
                    <div class="jogo-categoria">${resultado.categoria} - ${formatarDataParaExibicao(resultado.data)}</div>
                </div>
                
                <div class="sets-container">
                    <div class="sets-row">
                        <div class="set-registro">
                            <label>1º Set:</label>
                            <input type="number" class="placar-input" 
                                   placeholder="${resultado.jogador1Nome}" 
                                   id="edit-set1-j1" min="0" 
                                   value="${resultado.sets[0]?.placar1 || ''}">
                            <span>X</span>
                            <input type="number" class="placar-input" 
                                   placeholder="${resultado.jogador2Nome}" 
                                   id="edit-set1-j2" min="0" 
                                   value="${resultado.sets[0]?.placar2 || ''}">
                        </div>
                        
                        <div class="set-registro">
                            <label>2º Set:</label>
                            <input type="number" class="placar-input" 
                                   placeholder="${resultado.jogador1Nome}" 
                                   id="edit-set2-j1" min="0" 
                                   value="${resultado.sets[1]?.placar1 || ''}">
                            <span>X</span>
                            <input type="number" class="placar-input" 
                                   placeholder="${resultado.jogador2Nome}" 
                                   id="edit-set2-j2" min="0" 
                                   value="${resultado.sets[1]?.placar2 || ''}">
                        </div>
                        
                        <div class="set-registro">
                            <label>3º Set:</label>
                            <input type="number" class="placar-input" 
                                   placeholder="${resultado.jogador1Nome}" 
                                   id="edit-set3-j1" min="0" 
                                   value="${resultado.sets[2]?.placar1 || ''}">
                            <span>X</span>
                            <input type="number" class="placar-input" 
                                   placeholder="${resultado.jogador2Nome}" 
                                   id="edit-set3-j2" min="0" 
                                   value="${resultado.sets[2]?.placar2 || ''}">
                        </div>
                    </div>
                </div>
                
                <div class="modal-actions">
                    <button class="btn-cancelar" onclick="fecharModalEdicao()">Cancelar</button>
                    <button class="btn-salvar" onclick="salvarEdicaoResultado(${resultadoId})">Salvar Alterações</button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    modal.id = 'modal-edicao';
}

// Função para fechar modal de edição
function fecharModalEdicao() {
    const modal = document.getElementById('modal-edicao');
    if (modal) {
        modal.remove();
    }
}

// Função para salvar edição do resultado
function salvarEdicaoResultado(resultadoId) {
    const set1J1Input = document.getElementById('edit-set1-j1').value;
    const set1J2Input = document.getElementById('edit-set1-j2').value;
    const set2J1Input = document.getElementById('edit-set2-j1').value;
    const set2J2Input = document.getElementById('edit-set2-j2').value;
    const set3J1Input = document.getElementById('edit-set3-j1').value;
    const set3J2Input = document.getElementById('edit-set3-j2').value;
    
    const set1J1 = set1J1Input === '' ? null : parseInt(set1J1Input);
    const set1J2 = set1J2Input === '' ? null : parseInt(set1J2Input);
    const set2J1 = set2J1Input === '' ? null : parseInt(set2J1Input);
    const set2J2 = set2J2Input === '' ? null : parseInt(set2J2Input);
    const set3J1 = set3J1Input === '' ? null : parseInt(set3J1Input);
    const set3J2 = set3J2Input === '' ? null : parseInt(set3J2Input);
    
    // Validar se pelo menos os 2 primeiros sets foram preenchidos
    if (set1J1 === null || set1J2 === null) {
        alert('Por favor, preencha o placar completo do 1º set!');
        return;
    }
    
    if (set2J1 === null || set2J2 === null) {
        alert('Por favor, preencha o placar completo do 2º set!');
        return;
    }
    
    // Validar sets individuais (não pode haver empate)
    if (set1J1 === set1J2) {
        alert('Não pode haver empate no 1º set!');
        return;
    }
    
    if (set2J1 === set2J2) {
        alert('Não pode haver empate no 2º set!');
        return;
    }
    
    // Validar 3º set se preenchido
    if ((set3J1 !== null || set3J2 !== null)) {
        if (set3J1 === null || set3J2 === null) {
            alert('Se preencher o 3º set, deve preencher o placar completo!');
            return;
        }
        if (set3J1 === set3J2) {
            alert('Não pode haver empate no 3º set!');
            return;
        }
    }
    
    // Calcular vencedores de cada set
    const sets = [];
    let setsJogador1 = 0;
    let setsJogador2 = 0;
    
    // Set 1 (sempre presente)
    const vencedorSet1 = set1J1 > set1J2 ? 1 : 2;
    sets.push({ set: 1, placar1: set1J1, placar2: set1J2, vencedor: vencedorSet1 });
    if (vencedorSet1 === 1) setsJogador1++;
    else setsJogador2++;
    
    // Set 2 (sempre presente)
    const vencedorSet2 = set2J1 > set2J2 ? 1 : 2;
    sets.push({ set: 2, placar1: set2J1, placar2: set2J2, vencedor: vencedorSet2 });
    if (vencedorSet2 === 1) setsJogador1++;
    else setsJogador2++;
    
    // Set 3 (apenas se preenchido)
    if (set3J1 !== null && set3J2 !== null) {
        const vencedorSet3 = set3J1 > set3J2 ? 1 : 2;
        sets.push({ set: 3, placar1: set3J1, placar2: set3J2, vencedor: vencedorSet3 });
        if (vencedorSet3 === 1) setsJogador1++;
        else setsJogador2++;
    }
    
    // Validar lógica do jogo (melhor de 3)
    if (setsJogador1 === setsJogador2) {
        alert('Um jogador deve vencer pelo menos 2 sets! Verifique os placares.');
        return;
    }
    
    // Se alguém já ganhou 2 sets, não deveria ter 3º set
    if ((setsJogador1 === 2 || setsJogador2 === 2) && sets.length === 3) {
        if (setsJogador1 === 2 && setsJogador2 === 1) {
            // OK - jogador 1 ganhou 2-1
        } else if (setsJogador2 === 2 && setsJogador1 === 1) {
            // OK - jogador 2 ganhou 2-1
        } else {
            alert('Lógica incorreta: se um jogador já ganhou 2 sets, o jogo deveria ter terminado!');
            return;
        }
    }
    
    // Se ninguém ganhou 2 sets ainda, deve ter 3º set
    if (setsJogador1 === 1 && setsJogador2 === 1 && sets.length < 3) {
        alert('Como cada jogador ganhou 1 set, é necessário jogar o 3º set!');
        return;
    }
    
    // Encontrar o resultado existente e atualizar
    const resultadoExistente = db.getResultados().find(r => r.id === resultadoId);
    if (!resultadoExistente) {
        alert('Resultado não encontrado!');
        return;
    }
    
    const vencedorId = setsJogador1 > setsJogador2 ? resultadoExistente.jogador1Id : resultadoExistente.jogador2Id;
    const vencedorNome = setsJogador1 > setsJogador2 ? resultadoExistente.jogador1Nome : resultadoExistente.jogador2Nome;
    const perdedorId = setsJogador1 > setsJogador2 ? resultadoExistente.jogador2Id : resultadoExistente.jogador1Id;
    
    // Calcular pontos totais
    const totalPontosJ1 = set1J1 + set2J1 + (set3J1 !== null ? set3J1 : 0);
    const totalPontosJ2 = set1J2 + set2J2 + (set3J2 !== null ? set3J2 : 0);
    
    // Atualizar o resultado no banco
    const dadosAtualizados = {
        ...resultadoExistente,
        sets: sets,
        setsJogador1: setsJogador1,
        setsJogador2: setsJogador2,
        placar1: totalPontosJ1,
        placar2: totalPontosJ2,
        vencedorId: vencedorId,
        vencedorNome: vencedorNome,
        perdedorId: perdedorId
    };
    
    if (!db.updateResultado(resultadoId, dadosAtualizados)) {
        alert('Erro ao atualizar resultado!');
        return;
    }
    
    sincronizarDados();
    
    atualizarJogosPendentes();
    atualizarTabelaJogos();
    atualizarClassificacao();
    
    fecharModalEdicao();
    
    alert(`Resultado atualizado com sucesso!\nVencedor: ${vencedorNome} (${setsJogador1 > setsJogador2 ? setsJogador1 : setsJogador2}-${setsJogador1 > setsJogador2 ? setsJogador2 : setsJogador1})`);
}

// Atualizar filtro de categoria para classificação
function atualizarFiltroCategoriaClassificacao() {
    const select = document.getElementById('filtro-cat-classificacao');
    
    let html = '<option value="">Todas as categorias</option>';
    categorias.forEach(categoria => {
        html += `<option value="${categoria}">${categoria}</option>`;
    });
    
    select.innerHTML = html;
}

// Filtrar classificação por categoria
function filtrarClassificacao() {
    atualizarClassificacao();
}

// Atualizar classificação
function atualizarClassificacao() {
    const container = document.getElementById('classificacao-container');
    const filtroCategoria = document.getElementById('filtro-cat-classificacao')?.value || '';
    
    if (resultados.length === 0) {
        container.innerHTML = '<p>Nenhum resultado registrado ainda.</p>';
        return;
    }
    
    // Agrupar resultados por categoria
    const resultadosPorCategoria = {};
    resultados.forEach(resultado => {
        if (!resultadosPorCategoria[resultado.categoria]) {
            resultadosPorCategoria[resultado.categoria] = [];
        }
        resultadosPorCategoria[resultado.categoria].push(resultado);
    });
    
    // Filtrar por categoria se selecionada
    let categoriasFiltradas = Object.keys(resultadosPorCategoria);
    if (filtroCategoria) {
        categoriasFiltradas = categoriasFiltradas.filter(categoria => categoria === filtroCategoria);
    }
    
    let html = '';
    categoriasFiltradas.forEach(categoria => {
        // Calcular estatísticas dos jogadores
        const estatisticas = {};
        
        // Inicializar estatísticas para todos os jogadores da categoria
        const jogadoresCategoria = jogadores.filter(j => j.categoria === categoria);
        jogadoresCategoria.forEach(jogador => {
            estatisticas[jogador.id] = {
                nome: jogador.nome,
                jogos: 0,
                vitorias: 0,
                derrotas: 0,
                pontosPro: 0,
                pontosContra: 0,
                saldoPontos: 0,
                percentualVitorias: 0
            };
        });
        
        // Calcular estatísticas baseadas nos resultados
        resultadosPorCategoria[categoria].forEach(resultado => {
            // Jogador 1
            if (estatisticas[resultado.jogador1Id]) {
                estatisticas[resultado.jogador1Id].jogos++;
                estatisticas[resultado.jogador1Id].pontosPro += resultado.placar1;
                estatisticas[resultado.jogador1Id].pontosContra += resultado.placar2;
                
                if (resultado.vencedorId === resultado.jogador1Id) {
                    estatisticas[resultado.jogador1Id].vitorias++;
                } else {
                    estatisticas[resultado.jogador1Id].derrotas++;
                }
            }
            
            // Jogador 2
            if (estatisticas[resultado.jogador2Id]) {
                estatisticas[resultado.jogador2Id].jogos++;
                estatisticas[resultado.jogador2Id].pontosPro += resultado.placar2;
                estatisticas[resultado.jogador2Id].pontosContra += resultado.placar1;
                
                if (resultado.vencedorId === resultado.jogador2Id) {
                    estatisticas[resultado.jogador2Id].vitorias++;
                } else {
                    estatisticas[resultado.jogador2Id].derrotas++;
                }
            }
        });
        
        // Calcular saldo de pontos e percentual de vitórias
        Object.values(estatisticas).forEach(stat => {
            stat.saldoPontos = stat.pontosPro - stat.pontosContra;
            stat.percentualVitorias = stat.jogos > 0 ? (stat.vitorias / stat.jogos * 100) : 0;
        });
        
        // Ordenar por vitórias, depois por saldo de pontos
        const classificacao = Object.values(estatisticas)
            .filter(stat => stat.jogos > 0)
            .sort((a, b) => {
                if (b.vitorias !== a.vitorias) {
                    return b.vitorias - a.vitorias;
                }
                return b.saldoPontos - a.saldoPontos;
            });
        
        if (classificacao.length === 0) return;
        
        html += `
            <div class="classificacao-categoria">
                <div class="classificacao-header">
                    ${categoria}
                </div>
                <table class="classificacao-tabela">
                    <thead>
                        <tr>
                            <th>Pos.</th>
                            <th>Jogador</th>
                            <th>Jogos</th>
                            <th>Vitórias</th>
                            <th>Derrotas</th>
                            <th>Pontos Pró</th>
                            <th>Pontos Contra</th>
                            <th>Saldo</th>
                            <th>% Vitórias</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        classificacao.forEach((jogador, index) => {
            const posicaoClass = index === 0 ? 'posicao-1' : 
                               index === 1 ? 'posicao-2' : 
                               index === 2 ? 'posicao-3' : '';
            
            html += `
                <tr class="${posicaoClass}">
                    <td>${index + 1}º</td>
                    <td>${jogador.nome}</td>
                    <td>${jogador.jogos}</td>
                    <td>${jogador.vitorias}</td>
                    <td>${jogador.derrotas}</td>
                    <td>${jogador.pontosPro}</td>
                    <td>${jogador.pontosContra}</td>
                    <td>${jogador.saldoPontos > 0 ? '+' : ''}${jogador.saldoPontos}</td>
                    <td>${jogador.percentualVitorias.toFixed(1)}%</td>
                </tr>
            `;
        });
        
        html += `
                    </tbody>
                </table>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Funções de persistência de dados
function salvarDados() {
    localStorage.setItem('badminton_jogadores', JSON.stringify(jogadores));
    localStorage.setItem('badminton_jogos', JSON.stringify(jogos));
    localStorage.setItem('badminton_resultados', JSON.stringify(resultados));
    localStorage.setItem('badminton_categorias', JSON.stringify(categorias));
}

function carregarDados() {
    const jogadoresSalvos = localStorage.getItem('badminton_jogadores');
    const jogosSalvos = localStorage.getItem('badminton_jogos');
    const resultadosSalvos = localStorage.getItem('badminton_resultados');
    const categoriasSalvas = localStorage.getItem('badminton_categorias');
    
    if (jogadoresSalvos) {
        jogadores = JSON.parse(jogadoresSalvos);
    }
    
    if (jogosSalvos) {
        jogos = JSON.parse(jogosSalvos);
    }
    
    if (resultadosSalvos) {
        resultados = JSON.parse(resultadosSalvos);
    }
    
    if (categoriasSalvas) {
        categorias = JSON.parse(categoriasSalvas);
    }
}

// Função para limpar todos os dados (para desenvolvimento/teste)
function limparTodosDados() {
    if (confirm('ATENÇÃO: Isso irá apagar todos os dados do sistema. Continuar?')) {
        // Limpar dados do banco
        db.clearAll();
        
        // Sincronizar arrays locais
        sincronizarDados();
        
        atualizarListaJogadores();
        atualizarFiltroCategoria();
        atualizarTabelaJogos();
        atualizarJogosPendentes();
        atualizarClassificacao();
        
        alert('Todos os dados foram apagados!');
    }
}

// Função para criar dados de teste
function criarDadosTeste() {
    if (confirm('Isso irá criar dados de teste. Continuar?')) {
        // Limpar dados existentes
        jogadores = [];
        jogos = [];
        resultados = [];
        
        // Criar jogadores de teste
        const jogadoresTeste = [
            { id: 1, nome: 'João Silva', categoria: 'A-Masculino' },
            { id: 2, nome: 'Pedro Santos', categoria: 'A-Masculino' },
            { id: 3, nome: 'Maria Oliveira', categoria: 'A-Feminino' },
            { id: 4, nome: 'Ana Costa', categoria: 'A-Feminino' }
        ];
        
        jogadores = jogadoresTeste;
        
        // Gerar jogos automaticamente
        gerarTabelaJogos();
        
        alert('Dados de teste criados com sucesso!');
    }
}

// ===== FUNÇÕES DE CONFIGURAÇÃO DE CATEGORIAS =====

// Cadastro de nova categoria
document.addEventListener('DOMContentLoaded', function() {
    const formCategoria = document.getElementById('form-categoria');
    if (formCategoria) {
        formCategoria.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const nomeCategoria = document.getElementById('nome-categoria').value.trim();
            
            if (nomeCategoria) {
                try {
                    // Verificar se categoria já existe
                    if (categorias.includes(nomeCategoria)) {
                        alert('Esta categoria já existe!');
                        return;
                    }
                    
                    // Adicionar nova categoria ao banco
                    const novaCategoria = await db.addCategoria({ nome: nomeCategoria });
                    
                    if (novaCategoria) {
                        await sincronizarDados();
                        
                        // Atualizar todos os filtros
                        atualizarTodosFiltrosCategorias();
                        
                        // Atualizar lista de categorias
                        atualizarListaCategorias();
                        
                        // Limpar formulário
                        document.getElementById('nome-categoria').value = '';
                        
                        alert('Categoria adicionada com sucesso!');
                    } else {
                        alert('Erro ao adicionar categoria!');
                    }
                } catch (error) {
                    console.error('Erro ao adicionar categoria:', error);
                    alert('Erro ao adicionar categoria!');
                }
            }
        });
    }
    
    // Event listener para o formulário de edição
    const formEdicao = document.getElementById('form-editar-categoria');
    if (formEdicao) {
        formEdicao.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const categoriaOriginal = document.getElementById('categoria-original').value;
            const novaCategoria = document.getElementById('nova-categoria').value.trim();
            
            if (novaCategoria && categoriaOriginal) {
                if (editarCategoria(categoriaOriginal, novaCategoria)) {
                    fecharModalEdicao();
                    alert('Categoria editada com sucesso!');
                }
            }
        });
    }
});

// Fechar modal ao clicar fora dele
document.addEventListener('click', function(e) {
    const modal = document.getElementById('modal-editar-categoria');
    if (e.target === modal) {
        fecharModalEdicao();
    }
});

// Atualizar lista de categorias na aba de configuração
function atualizarListaCategorias() {
    const container = document.getElementById('lista-categorias');
    
    if (categorias.length === 0) {
        container.innerHTML = '<p>Nenhuma categoria cadastrada.</p>';
        return;
    }
    
    // Verificar se há categorias inválidas
    const categoriasInvalidas = categorias.filter(cat => !cat || cat === 'undefined' || cat === 'null');
    
    let html = '';
    
    // Adicionar botão para limpar categorias inválidas se existirem
    if (categoriasInvalidas.length > 0) {
        html += `
            <div class="categoria-item" style="background-color: #ffe6e6; border: 1px solid #ff9999;">
                <div class="categoria-info">
                    <span style="color: #cc0000; font-weight: bold;">⚠️ ${categoriasInvalidas.length} categoria(s) inválida(s) encontrada(s)</span>
                </div>
                <div class="categoria-acoes">
                    <button class="btn-remover" onclick="limparCategoriasInvalidas()" style="background-color: #ff4444;">
                        Limpar Todas
                    </button>
                </div>
            </div>
        `;
    }
    
    categorias.forEach((categoria, index) => {
        const isInvalid = !categoria || categoria === 'undefined' || categoria === 'null';
        const displayName = isInvalid ? `❌ ${categoria || 'undefined'}` : categoria;
        const itemStyle = isInvalid ? 'style="background-color: #fff0f0; border-left: 3px solid #ff6666;"' : '';
        
        html += `
            <div class="categoria-item" ${itemStyle}>
                <div class="categoria-info">
                    <span class="categoria-nome">${displayName}</span>
                </div>
                <div class="categoria-acoes">
                    ${!isInvalid ? `<button class="btn-editar" onclick="abrirModalEdicao('${categoria}')">Editar</button>` : ''}
                    <button class="btn-remover" onclick="removerCategoria('${categoria}')">
                        Remover
                    </button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

// Remover categoria
async function removerCategoria(nomeCategoria) {
    // Tratar categorias inválidas (undefined, null, etc.)
    const isInvalidCategory = !nomeCategoria || nomeCategoria === 'undefined' || nomeCategoria === 'null';
    
    if (isInvalidCategory) {
        if (confirm('Deseja remover esta categoria inválida?')) {
            // Remover categoria inválida do array local
            const index = categorias.indexOf(nomeCategoria);
            if (index > -1) {
                categorias.splice(index, 1);
            }
            
            // Tentar encontrar e remover do banco também
            const categoriasDB = await db.getCategorias();
            const categoriaInvalida = categoriasDB.find(cat => !cat.nome || cat.nome === 'undefined' || cat.nome === 'null' || cat.nome === nomeCategoria);
            
            if (categoriaInvalida) {
                await db.removeCategoria(categoriaInvalida.id);
            }
            
            await sincronizarDados();
            atualizarTodosFiltrosCategorias();
            atualizarListaCategorias();
            
            alert('Categoria inválida removida com sucesso!');
            return;
        }
        return;
    }
    
    // Verificar se há jogadores cadastrados nesta categoria
    const jogadoresNaCategoria = jogadores.filter(j => j.categoria === nomeCategoria);
    
    if (jogadoresNaCategoria.length > 0) {
        alert(`Não é possível remover a categoria "${nomeCategoria}" pois há ${jogadoresNaCategoria.length} jogador(es) cadastrado(s) nela.`);
        return;
    }
    
    if (confirm(`Tem certeza que deseja remover a categoria "${nomeCategoria}"?`)) {
        try {
            // Encontrar categoria no banco
            const categoriasDB = await db.getCategorias();
            const categoria = categoriasDB.find(cat => cat.nome === nomeCategoria);
            
            if (categoria) {
                const sucesso = await db.removeCategoria(categoria.id);
                if (sucesso) {
                    await sincronizarDados();
            
                    // Atualizar todos os filtros
                    atualizarTodosFiltrosCategorias();
                    
                    // Atualizar lista de categorias
                    atualizarListaCategorias();
                    
                    alert('Categoria removida com sucesso!');
                } else {
                    alert('Erro ao remover categoria!');
                }
            } else {
                alert('Categoria não encontrada!');
            }
        } catch (error) {
            console.error('Erro ao remover categoria:', error);
            alert('Erro ao remover categoria!');
        }

    }
}

// Função para limpar todas as categorias inválidas
function limparCategoriasInvalidas() {
    if (confirm('Deseja remover TODAS as categorias inválidas? Esta ação não pode ser desfeita.')) {
        // Filtrar categorias válidas
        const categoriasValidas = categorias.filter(cat => cat && cat !== 'undefined' && cat !== 'null');
        
        // Remover categorias inválidas do banco
        const categoriasDB = db.getCategorias();
        categoriasDB.forEach(cat => {
            if (!cat.nome || cat.nome === 'undefined' || cat.nome === 'null') {
                db.removeCategoria(cat.id);
            }
        });
        
        // Atualizar array local
        categorias = categoriasValidas;
        
        // Sincronizar e atualizar interface
        sincronizarDados();
        atualizarTodosFiltrosCategorias();
        atualizarListaCategorias();
        
        alert('Todas as categorias inválidas foram removidas com sucesso!');
    }
}

// Atualizar todos os filtros de categorias
function atualizarTodosFiltrosCategorias() {
    atualizarFiltroCategoria();
    atualizarFiltroCategoriaResultados();
    atualizarFiltroCategoriaClassificacao();
    atualizarSelectCategoriaJogador();
}

// Atualizar select de categoria no cadastro de jogadores
function atualizarSelectCategoriaJogador() {
    const select = document.getElementById('categoria');
    if (select) {
        let html = '<option value="">Selecione uma categoria</option>';
        categorias.forEach(categoria => {
            html += `<option value="${categoria}">${categoria}</option>`;
        });
        select.innerHTML = html;
    }
}

// Abrir modal de edição de categoria
function abrirModalEdicao(categoriaAtual) {
    const modal = document.getElementById('modal-editar-categoria');
    const inputOriginal = document.getElementById('categoria-original');
    const inputNova = document.getElementById('nova-categoria');
    
    inputOriginal.value = categoriaAtual;
    inputNova.value = categoriaAtual;
    
    modal.style.display = 'flex';
    inputNova.focus();
    inputNova.select();
}

// Fechar modal de edição
function fecharModalEdicao() {
    const modal = document.getElementById('modal-editar-categoria');
    modal.style.display = 'none';
    
    // Limpar campos
    document.getElementById('categoria-original').value = '';
    document.getElementById('nova-categoria').value = '';
}

// Editar categoria
async function editarCategoria(categoriaOriginal, novaCategoria) {
    try {
        // Verificar se a nova categoria já existe
        if (categorias.includes(novaCategoria) && novaCategoria !== categoriaOriginal) {
            alert('Esta categoria já existe!');
            return false;
        }
        
        // Encontrar categoria no banco
        const categoriasDB = await db.getCategorias();
        const categoria = categoriasDB.find(cat => cat.nome === categoriaOriginal);
        
        if (categoria) {
            const sucesso = await db.updateCategoria(categoria.id, { nome: novaCategoria });
            if (sucesso) {
                // Atualizar categoria em todos os jogadores
                const jogadoresDB = await db.getJogadores();
                for (const jogador of jogadoresDB) {
                    if (jogador.categoria === categoriaOriginal) {
                        await db.updateJogador(jogador.id, { ...jogador, categoria: novaCategoria });
                    }
                }
                
                // Atualizar categoria em todos os jogos
                const jogosDB = await db.getJogos();
                for (const jogo of jogosDB) {
                    if (jogo.categoria === categoriaOriginal) {
                        await db.updateJogo(jogo.id, { ...jogo, categoria: novaCategoria });
                    }
                }
                
                // Atualizar categoria em todos os resultados
                const resultadosDB = await db.getResultados();
                for (const resultado of resultadosDB) {
                    if (resultado.categoria === categoriaOriginal) {
                        await db.updateResultado(resultado.id, { ...resultado, categoria: novaCategoria });
                    }
                }
                
                // Sincronizar dados
                await sincronizarDados();
                
                // Atualizar todos os filtros e listas
                atualizarTodosFiltrosCategorias();
                atualizarListaCategorias();
                atualizarListaJogadores();
                atualizarTabelaJogos();
                atualizarJogosPendentes();
                atualizarClassificacao();
                 
                 return true;
             }
         }
         
         return false;
     } catch (error) {
         console.error('Erro ao editar categoria:', error);
         alert('Erro ao editar categoria!');
         return false;
     }
 }

// Adicionar botão de teste (apenas para desenvolvimento)
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    window.addEventListener('DOMContentLoaded', function() {
        const header = document.querySelector('header');
        const btnTeste = document.createElement('button');
        btnTeste.textContent = 'Criar Dados de Teste';
        btnTeste.onclick = criarDadosTeste;
        btnTeste.style.cssText = 'position: absolute; top: 10px; right: 10px; padding: 5px 10px; background: #28a745; color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 12px;';
        header.style.position = 'relative';
        header.appendChild(btnTeste);
    });
}