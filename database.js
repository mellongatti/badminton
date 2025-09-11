// Sistema de Banco de Dados Local para Torneio de Badminton
// Utiliza localStorage para persistência de dados

class BadmintonDatabase {
    constructor() {
        this.keys = {
            jogadores: 'badminton_jogadores',
            categorias: 'badminton_categorias',
            jogos: 'badminton_jogos',
            resultados: 'badminton_resultados',
            historico: 'badminton_historico',
            configuracoes: 'badminton_configuracoes'
        };
        this.initializeDatabase();
    }

    // Inicializa o banco de dados com estruturas padrão
    initializeDatabase() {
        if (!this.getData('jogadores')) {
            this.saveData('jogadores', []);
        }
        if (!this.getData('categorias')) {
            this.saveData('categorias', []);
        }
        if (!this.getData('jogos')) {
            this.saveData('jogos', []);
        }
        if (!this.getData('resultados')) {
            this.saveData('resultados', []);
        }
        if (!this.getData('historico')) {
            this.saveData('historico', []);
        }
        if (!this.getData('configuracoes')) {
            this.saveData('configuracoes', {
                torneioAtivo: false,
                dataInicio: null,
                dataFim: null,
                nomeEvento: 'Torneio de Badminton'
            });
        }
    }

    // Operações básicas de dados
    getData(table) {
        try {
            const data = localStorage.getItem(this.keys[table]);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error(`Erro ao carregar dados da tabela ${table}:`, error);
            return null;
        }
    }

    saveData(table, data) {
        try {
            localStorage.setItem(this.keys[table], JSON.stringify(data));
            return true;
        } catch (error) {
            console.error(`Erro ao salvar dados na tabela ${table}:`, error);
            return false;
        }
    }

    // CRUD para Jogadores
    getJogadores() {
        return this.getData('jogadores') || [];
    }

    addJogador(jogador) {
        const jogadores = this.getJogadores();
        const novoJogador = {
            id: Date.now().toString(),
            nome: jogador.nome,
            categoria: jogador.categoria,
            dataCadastro: new Date().toISOString(),
            ativo: true
        };
        jogadores.push(novoJogador);
        return this.saveData('jogadores', jogadores) ? novoJogador : null;
    }

    updateJogador(id, dadosAtualizados) {
        const jogadores = this.getJogadores();
        const index = jogadores.findIndex(j => j.id === id);
        if (index !== -1) {
            jogadores[index] = { ...jogadores[index], ...dadosAtualizados };
            return this.saveData('jogadores', jogadores);
        }
        return false;
    }

    removeJogador(id) {
        const jogadores = this.getJogadores();
        const novaLista = jogadores.filter(j => j.id !== id);
        return this.saveData('jogadores', novaLista);
    }

    // CRUD para Categorias
    getCategorias() {
        return this.getData('categorias') || [];
    }

    addCategoria(categoria) {
        const categorias = this.getCategorias();
        const novaCategoria = {
            id: Date.now().toString(),
            nome: categoria.nome,
            dataCriacao: new Date().toISOString(),
            ativa: true
        };
        categorias.push(novaCategoria);
        return this.saveData('categorias', categorias) ? novaCategoria : null;
    }

    updateCategoria(id, dadosAtualizados) {
        const categorias = this.getCategorias();
        const index = categorias.findIndex(c => c.id === id);
        if (index !== -1) {
            categorias[index] = { ...categorias[index], ...dadosAtualizados };
            return this.saveData('categorias', categorias);
        }
        return false;
    }

    removeCategoria(id) {
        const categorias = this.getCategorias();
        const novaLista = categorias.filter(c => c.id !== id);
        return this.saveData('categorias', novaLista);
    }

    // CRUD para Jogos
    getJogos() {
        return this.getData('jogos') || [];
    }

    addJogo(jogo) {
        const jogos = this.getJogos();
        const novoJogo = {
            id: Date.now().toString(),
            jogador1: jogo.jogador1,
            jogador2: jogo.jogador2,
            categoria: jogo.categoria,
            status: 'pendente', // pendente, em_andamento, finalizado
            resultado: null,
            dataCriacao: new Date().toISOString(),
            dataInicio: null,
            dataFim: null
        };
        jogos.push(novoJogo);
        return this.saveData('jogos', jogos) ? novoJogo : null;
    }

    updateJogo(id, dadosAtualizados) {
        const jogos = this.getJogos();
        const index = jogos.findIndex(j => j.id === id);
        if (index !== -1) {
            jogos[index] = { ...jogos[index], ...dadosAtualizados };
            return this.saveData('jogos', jogos);
        }
        return false;
    }

    finalizarJogo(id, resultado) {
        const jogo = this.getJogos().find(j => j.id === id);
        if (jogo) {
            const dadosAtualizados = {
                status: 'finalizado',
                resultado: resultado,
                dataFim: new Date().toISOString()
            };
            
            // Atualiza o jogo
            const sucesso = this.updateJogo(id, dadosAtualizados);
            
            // Adiciona ao histórico
            if (sucesso) {
                this.addHistorico({
                    tipo: 'jogo_finalizado',
                    jogoId: id,
                    dados: { ...jogo, ...dadosAtualizados }
                });
            }
            
            return sucesso;
        }
        return false;
    }

    // CRUD para Resultados
    getResultados() {
        return this.getData('resultados') || [];
    }

    addResultado(resultado) {
        const resultados = this.getResultados();
        const novoResultado = {
            id: Date.now().toString(),
            timestamp: new Date().toISOString(),
            ...resultado
        };
        resultados.push(novoResultado);
        
        // Também finalizar o jogo correspondente
        if (resultado.jogoId) {
            this.finalizarJogo(resultado.jogoId, resultado);
        }
        
        return this.saveData('resultados', resultados) ? novoResultado : null;
    }

    updateResultado(id, dadosAtualizados) {
        const resultados = this.getResultados();
        const index = resultados.findIndex(r => r.id === id);
        if (index !== -1) {
            resultados[index] = { ...resultados[index], ...dadosAtualizados };
            return this.saveData('resultados', resultados);
        }
        return false;
    }

    removeResultado(id) {
        const resultados = this.getResultados();
        const novaLista = resultados.filter(r => r.id !== id);
        return this.saveData('resultados', novaLista);
    }

    // CRUD para Histórico
    getHistorico() {
        return this.getData('historico') || [];
    }

    addHistorico(entrada) {
        const historico = this.getHistorico();
        const novaEntrada = {
            id: Date.now().toString(),
            timestamp: new Date().toISOString(),
            ...entrada
        };
        historico.push(novaEntrada);
        return this.saveData('historico', historico);
    }

    // Configurações
    getConfiguracoes() {
        return this.getData('configuracoes') || {};
    }

    updateConfiguracoes(novasConfiguracoes) {
        const configuracoes = this.getConfiguracoes();
        const configuracoesAtualizadas = { ...configuracoes, ...novasConfiguracoes };
        return this.saveData('configuracoes', configuracoesAtualizadas);
    }

    // Métodos de consulta avançada
    getJogosPorCategoria(categoria) {
        return this.getJogos().filter(jogo => jogo.categoria === categoria);
    }

    getJogosPorStatus(status) {
        return this.getJogos().filter(jogo => jogo.status === status);
    }

    getJogadoresPorCategoria(categoria) {
        return this.getJogadores().filter(jogador => jogador.categoria === categoria && jogador.ativo);
    }

    // Métodos de backup e restauração
    exportarDados() {
        const dados = {
            jogadores: this.getJogadores(),
            categorias: this.getCategorias(),
            jogos: this.getJogos(),
            historico: this.getHistorico(),
            configuracoes: this.getConfiguracoes(),
            dataExportacao: new Date().toISOString()
        };
        return JSON.stringify(dados, null, 2);
    }

    importarDados(dadosJson) {
        try {
            const dados = JSON.parse(dadosJson);
            
            if (dados.jogadores) this.saveData('jogadores', dados.jogadores);
            if (dados.categorias) this.saveData('categorias', dados.categorias);
            if (dados.jogos) this.saveData('jogos', dados.jogos);
            if (dados.historico) this.saveData('historico', dados.historico);
            if (dados.configuracoes) this.saveData('configuracoes', dados.configuracoes);
            
            return true;
        } catch (error) {
            console.error('Erro ao importar dados:', error);
            return false;
        }
    }

    // Limpar todos os dados
    limparTodosDados() {
        Object.values(this.keys).forEach(key => {
            localStorage.removeItem(key);
        });
        this.initializeDatabase();
    }
}

// Instância global do banco de dados
const db = new BadmintonDatabase();

// Exportar para uso em outros arquivos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BadmintonDatabase;
}