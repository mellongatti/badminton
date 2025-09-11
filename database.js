// Sistema de Banco de Dados com Supabase para Torneio de Badminton
// Migrado do localStorage para Supabase PostgreSQL

class BadmintonDatabase {
    constructor() {
        this.supabase = null;
        this.isOnline = false;
        this.localBackup = {
            jogadores: 'badminton_jogadores',
            categorias: 'badminton_categorias',
            jogos: 'badminton_jogos',
            resultados: 'badminton_resultados',
            historico: 'badminton_historico',
            configuracoes: 'badminton_configuracoes'
        };
        this.initializeDatabase();
    }

    // Inicializa o banco de dados
    async initializeDatabase() {
        try {
            // Aguardar a configuração do Supabase
            await this.waitForSupabase();
            
            if (this.supabase) {
                this.isOnline = true;
                console.log('✅ Banco de dados Supabase inicializado');
                
                // Criar tabelas se não existirem
                await this.createTablesIfNotExist();
                
                // Migração automática desabilitada - aplicação inicia limpa
                // Para migrar dados manualmente, use: await db.migrateFromLocalStorage();
                console.log('✅ Aplicação iniciada sem dados de teste - pronta para novos cadastros');
            } else {
                console.warn('⚠️ Supabase não disponível, usando localStorage como fallback');
                this.isOnline = false;
            }
        } catch (error) {
            console.error('❌ Erro ao inicializar banco:', error);
            this.isOnline = false;
        }
    }

    // Aguardar o Supabase estar disponível
    async waitForSupabase() {
        let attempts = 0;
        const maxAttempts = 10;
        
        while (attempts < maxAttempts) {
            if (window.supabaseConfig && window.supabaseConfig.getClient()) {
                this.supabase = window.supabaseConfig.getClient();
                return;
            }
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
    }

    // Criar tabelas no Supabase se não existirem
    async createTablesIfNotExist() {
        try {
            // As tabelas serão criadas via SQL no painel do Supabase
            // Por enquanto, apenas verificamos se conseguimos acessar
            const { data, error } = await this.supabase.from('jogadores').select('count').limit(1);
            
            if (error && error.code === 'PGRST116') {
                console.log('📋 Tabelas precisam ser criadas no Supabase. Veja o console para os comandos SQL.');
                this.showCreateTableSQL();
            }
        } catch (error) {
            console.error('Erro ao verificar tabelas:', error);
        }
    }

    // Mostrar comandos SQL para criar tabelas
    showCreateTableSQL() {
        const sql = `
-- Execute estes comandos no SQL Editor do Supabase:

-- Tabela de jogadores
CREATE TABLE IF NOT EXISTS jogadores (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome TEXT NOT NULL,
    categoria TEXT NOT NULL,
    data_cadastro TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ativo BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de categorias
CREATE TABLE IF NOT EXISTS categorias (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE,
    data_criacao TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ativa BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de jogos
CREATE TABLE IF NOT EXISTS jogos (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    jogador1 TEXT NOT NULL,
    jogador2 TEXT NOT NULL,
    categoria TEXT NOT NULL,
    status TEXT DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'finalizado')),
    resultado JSONB,
    data_criacao TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    data_inicio TIMESTAMP WITH TIME ZONE,
    data_fim TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de resultados
CREATE TABLE IF NOT EXISTS resultados (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    jogo_id UUID REFERENCES jogos(id),
    dados JSONB NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de histórico
CREATE TABLE IF NOT EXISTS historico (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    tipo TEXT NOT NULL,
    jogo_id UUID,
    dados JSONB,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de configurações
CREATE TABLE IF NOT EXISTS configuracoes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    chave TEXT NOT NULL UNIQUE,
    valor JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Inserir configurações padrão
INSERT INTO configuracoes (chave, valor) VALUES 
('torneio_config', '{
    "torneioAtivo": false,
    "dataInicio": null,
    "dataFim": null,
    "nomeEvento": "Torneio de Badminton"
}'::jsonb)
ON CONFLICT (chave) DO NOTHING;

-- Habilitar RLS (Row Level Security)
ALTER TABLE jogadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE jogos ENABLE ROW LEVEL SECURITY;
ALTER TABLE resultados ENABLE ROW LEVEL SECURITY;
ALTER TABLE historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE configuracoes ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso (permitir tudo por enquanto)
CREATE POLICY "Permitir tudo para jogadores" ON jogadores FOR ALL USING (true);
CREATE POLICY "Permitir tudo para categorias" ON categorias FOR ALL USING (true);
CREATE POLICY "Permitir tudo para jogos" ON jogos FOR ALL USING (true);
CREATE POLICY "Permitir tudo para resultados" ON resultados FOR ALL USING (true);
CREATE POLICY "Permitir tudo para historico" ON historico FOR ALL USING (true);
CREATE POLICY "Permitir tudo para configuracoes" ON configuracoes FOR ALL USING (true);
        `;
        
        console.log(sql);
        alert('📋 Comandos SQL para criar tabelas foram exibidos no console. Copie e execute no SQL Editor do Supabase.');
    }

    // Migrar dados do localStorage para Supabase
    async migrateFromLocalStorage() {
        try {
            const localData = {
                jogadores: this.getLocalData('jogadores'),
                categorias: this.getLocalData('categorias'),
                jogos: this.getLocalData('jogos'),
                resultados: this.getLocalData('resultados'),
                historico: this.getLocalData('historico')
            };

            let hasMigration = false;
            
            for (const [table, data] of Object.entries(localData)) {
                if (data && data.length > 0) {
                    console.log(`🔄 Migrando ${data.length} registros de ${table}...`);
                    hasMigration = true;
                    
                    // Migrar dados para Supabase
                    for (const item of data) {
                        await this.migrateItem(table, item);
                    }
                }
            }
            
            if (hasMigration) {
                console.log('✅ Migração concluída! Dados do localStorage foram transferidos para Supabase.');
            }
        } catch (error) {
            console.error('❌ Erro na migração:', error);
        }
    }

    // Migrar um item específico
    async migrateItem(table, item) {
        try {
            // Remover o ID antigo e deixar o Supabase gerar um novo UUID
            const { id, ...itemData } = item;
            
            if (table === 'jogos') {
                // Ajustar campos para o formato do Supabase
                itemData.data_criacao = item.dataCriacao;
                itemData.data_inicio = item.dataInicio;
                itemData.data_fim = item.dataFim;
                delete itemData.dataCriacao;
                delete itemData.dataInicio;
                delete itemData.dataFim;
            }
            
            const { error } = await this.supabase
                .from(table)
                .insert(itemData);
                
            if (error) {
                console.error(`Erro ao migrar item de ${table}:`, error);
            }
        } catch (error) {
            console.error(`Erro na migração do item:`, error);
        }
    }

    // Operações básicas de dados
    getLocalData(table) {
        try {
            const data = localStorage.getItem(this.localBackup[table]);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error(`Erro ao carregar dados locais de ${table}:`, error);
            return null;
        }
    }

    saveLocalData(table, data) {
        try {
            localStorage.setItem(this.localBackup[table], JSON.stringify(data));
            return true;
        } catch (error) {
            console.error(`Erro ao salvar dados locais de ${table}:`, error);
            return false;
        }
    }

    // CRUD para Jogadores
    async getJogadores() {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('jogadores')
                    .select('*')
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                return data || [];
            } else {
                // Retorna array vazio quando offline - sem fallback para localStorage
                console.log('📱 Modo offline: nenhum jogador disponível');
                return [];
            }
        } catch (error) {
            console.error('Erro ao buscar jogadores:', error);
            // Retorna array vazio em caso de erro - sem fallback para localStorage
            return [];
        }
    }

    async addJogador(jogador) {
        try {
            const novoJogador = {
                nome: jogador.nome,
                categoria: jogador.categoria,
                data_cadastro: new Date().toISOString(),
                ativo: true
            };

            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('jogadores')
                    .insert(novoJogador)
                    .select()
                    .single();
                    
                if (error) throw error;
                
                // Backup local
                const jogadores = await this.getJogadores();
                this.saveLocalData('jogadores', jogadores);
                
                return data;
            } else {
                // Fallback para localStorage
                const jogadores = this.getLocalData('jogadores') || [];
                const jogadorLocal = {
                    id: Date.now().toString(),
                    ...novoJogador,
                    dataCadastro: novoJogador.data_cadastro
                };
                jogadores.push(jogadorLocal);
                this.saveLocalData('jogadores', jogadores);
                return jogadorLocal;
            }
        } catch (error) {
            console.error('Erro ao adicionar jogador:', error);
            return null;
        }
    }

    async updateJogador(id, dadosAtualizados) {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('jogadores')
                    .update(dadosAtualizados)
                    .eq('id', id)
                    .select()
                    .single();
                    
                if (error) throw error;
                
                // Backup local
                const jogadores = await this.getJogadores();
                this.saveLocalData('jogadores', jogadores);
                
                return true;
            } else {
                // Fallback para localStorage
                const jogadores = this.getLocalData('jogadores') || [];
                const index = jogadores.findIndex(j => j.id === id);
                if (index !== -1) {
                    jogadores[index] = { ...jogadores[index], ...dadosAtualizados };
                    return this.saveLocalData('jogadores', jogadores);
                }
                return false;
            }
        } catch (error) {
            console.error('Erro ao atualizar jogador:', error);
            return false;
        }
    }

    async removeJogador(id) {
        try {
            if (this.isOnline && this.supabase) {
                const { error } = await this.supabase
                    .from('jogadores')
                    .delete()
                    .eq('id', id);
                    
                if (error) throw error;
                
                // Backup local
                const jogadores = await this.getJogadores();
                this.saveLocalData('jogadores', jogadores);
                
                return true;
            } else {
                // Fallback para localStorage
                const jogadores = this.getLocalData('jogadores') || [];
                const novaLista = jogadores.filter(j => j.id !== id);
                return this.saveLocalData('jogadores', novaLista);
            }
        } catch (error) {
            console.error('Erro ao remover jogador:', error);
            return false;
        }
    }

    // CRUD para Categorias
    async getCategorias() {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('categorias')
                    .select('*')
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                return data || [];
            } else {
                console.log('📱 Modo offline: nenhuma categoria disponível');
                return [];
            }
        } catch (error) {
            console.error('Erro ao buscar categorias:', error);
            return [];
        }
    }

    async addCategoria(categoria) {
        try {
            const novaCategoria = {
                nome: categoria.nome,
                data_criacao: new Date().toISOString(),
                ativa: true
            };

            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('categorias')
                    .insert(novaCategoria)
                    .select()
                    .single();
                    
                if (error) throw error;
                
                // Backup local
                const categorias = await this.getCategorias();
                this.saveLocalData('categorias', categorias);
                
                return data;
            } else {
                // Fallback para localStorage
                const categorias = this.getLocalData('categorias') || [];
                const categoriaLocal = {
                    id: Date.now().toString(),
                    ...novaCategoria,
                    dataCriacao: novaCategoria.data_criacao
                };
                categorias.push(categoriaLocal);
                this.saveLocalData('categorias', categorias);
                return categoriaLocal;
            }
        } catch (error) {
            console.error('Erro ao adicionar categoria:', error);
            return null;
        }
    }

    async updateCategoria(id, dadosAtualizados) {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('categorias')
                    .update(dadosAtualizados)
                    .eq('id', id)
                    .select()
                    .single();
                    
                if (error) throw error;
                return true;
            } else {
                const categorias = this.getLocalData('categorias') || [];
                const index = categorias.findIndex(c => c.id === id);
                if (index !== -1) {
                    categorias[index] = { ...categorias[index], ...dadosAtualizados };
                    return this.saveLocalData('categorias', categorias);
                }
                return false;
            }
        } catch (error) {
            console.error('Erro ao atualizar categoria:', error);
            return false;
        }
    }

    async removeCategoria(id) {
        try {
            if (this.isOnline && this.supabase) {
                const { error } = await this.supabase
                    .from('categorias')
                    .delete()
                    .eq('id', id);
                    
                if (error) throw error;
                return true;
            } else {
                const categorias = this.getLocalData('categorias') || [];
                const novaLista = categorias.filter(c => c.id !== id);
                return this.saveLocalData('categorias', novaLista);
            }
        } catch (error) {
            console.error('Erro ao remover categoria:', error);
            return false;
        }
    }

    // CRUD para Jogos
    async getJogos() {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('jogos')
                    .select('*')
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                return data || [];
            } else {
                console.log('📱 Modo offline: nenhum jogo disponível');
                return [];
            }
        } catch (error) {
            console.error('Erro ao buscar jogos:', error);
            return [];
        }
    }

    async addJogo(jogo) {
        try {
            const novoJogo = {
                jogador1: jogo.jogador1,
                jogador2: jogo.jogador2,
                categoria: jogo.categoria,
                status: 'pendente',
                resultado: null,
                data_criacao: new Date().toISOString(),
                data_inicio: null,
                data_fim: null
            };

            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('jogos')
                    .insert(novoJogo)
                    .select()
                    .single();
                    
                if (error) throw error;
                return data;
            } else {
                const jogos = this.getLocalData('jogos') || [];
                const jogoLocal = {
                    id: Date.now().toString(),
                    ...novoJogo,
                    dataCriacao: novoJogo.data_criacao,
                    dataInicio: novoJogo.data_inicio,
                    dataFim: novoJogo.data_fim
                };
                jogos.push(jogoLocal);
                this.saveLocalData('jogos', jogos);
                return jogoLocal;
            }
        } catch (error) {
            console.error('Erro ao adicionar jogo:', error);
            return null;
        }
    }

    async updateJogo(id, dadosAtualizados) {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('jogos')
                    .update(dadosAtualizados)
                    .eq('id', id)
                    .select()
                    .single();
                    
                if (error) throw error;
                return true;
            } else {
                const jogos = this.getLocalData('jogos') || [];
                const index = jogos.findIndex(j => j.id === id);
                if (index !== -1) {
                    jogos[index] = { ...jogos[index], ...dadosAtualizados };
                    return this.saveLocalData('jogos', jogos);
                }
                return false;
            }
        } catch (error) {
            console.error('Erro ao atualizar jogo:', error);
            return false;
        }
    }

    async finalizarJogo(id, resultado) {
        try {
            const dadosAtualizados = {
                status: 'finalizado',
                resultado: resultado,
                data_fim: new Date().toISOString()
            };
            
            const sucesso = await this.updateJogo(id, dadosAtualizados);
            
            if (sucesso) {
                await this.addHistorico({
                    tipo: 'jogo_finalizado',
                    jogo_id: id,
                    dados: dadosAtualizados
                });
            }
            
            return sucesso;
        } catch (error) {
            console.error('Erro ao finalizar jogo:', error);
            return false;
        }
    }

    async removeJogo(id) {
        try {
            if (this.isOnline && this.supabase) {
                const { error } = await this.supabase
                    .from('jogos')
                    .delete()
                    .eq('id', id);
                    
                if (error) throw error;
                
                // Backup local
                const jogos = await this.getJogos();
                this.saveLocalData('jogos', jogos);
                
                return true;
            } else {
                // Fallback para localStorage
                const jogos = this.getLocalData('jogos') || [];
                const novaLista = jogos.filter(j => j.id !== id);
                return this.saveLocalData('jogos', novaLista);
            }
        } catch (error) {
            console.error('Erro ao remover jogo:', error);
            return false;
        }
    }

    // CRUD para Resultados
    async getResultados() {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('resultados')
                    .select('*')
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                return data || [];
            } else {
                console.log('📱 Modo offline: nenhum resultado disponível');
                return [];
            }
        } catch (error) {
            console.error('Erro ao buscar resultados:', error);
            return [];
        }
    }

    async addResultado(resultado) {
        try {
            const novoResultado = {
                jogo_id: resultado.jogoId,
                dados: resultado,
                timestamp: new Date().toISOString()
            };

            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('resultados')
                    .insert(novoResultado)
                    .select()
                    .single();
                    
                if (error) throw error;
                
                // Finalizar o jogo correspondente
                if (resultado.jogoId) {
                    await this.finalizarJogo(resultado.jogoId, resultado);
                }
                
                return data;
            } else {
                const resultados = this.getLocalData('resultados') || [];
                const resultadoLocal = {
                    id: Date.now().toString(),
                    ...novoResultado,
                    jogoId: resultado.jogoId
                };
                resultados.push(resultadoLocal);
                this.saveLocalData('resultados', resultados);
                
                if (resultado.jogoId) {
                    await this.finalizarJogo(resultado.jogoId, resultado);
                }
                
                return resultadoLocal;
            }
        } catch (error) {
            console.error('Erro ao adicionar resultado:', error);
            return null;
        }
    }

    async updateResultado(id, dadosAtualizados) {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('resultados')
                    .update(dadosAtualizados)
                    .eq('id', id)
                    .select()
                    .single();
                    
                if (error) throw error;
                return true;
            } else {
                const resultados = this.getLocalData('resultados') || [];
                const index = resultados.findIndex(r => r.id === id);
                if (index !== -1) {
                    resultados[index] = { ...resultados[index], ...dadosAtualizados };
                    return this.saveLocalData('resultados', resultados);
                }
                return false;
            }
        } catch (error) {
            console.error('Erro ao atualizar resultado:', error);
            return false;
        }
    }

    async removeResultado(id) {
        try {
            if (this.isOnline && this.supabase) {
                const { error } = await this.supabase
                    .from('resultados')
                    .delete()
                    .eq('id', id);
                    
                if (error) throw error;
                return true;
            } else {
                const resultados = this.getLocalData('resultados') || [];
                const novaLista = resultados.filter(r => r.id !== id);
                return this.saveLocalData('resultados', novaLista);
            }
        } catch (error) {
            console.error('Erro ao remover resultado:', error);
            return false;
        }
    }

    // CRUD para Histórico
    async getHistorico() {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('historico')
                    .select('*')
                    .order('created_at', { ascending: false });
                    
                if (error) throw error;
                return data || [];
            } else {
                console.log('📱 Modo offline: nenhum histórico disponível');
                return [];
            }
        } catch (error) {
            console.error('Erro ao buscar histórico:', error);
            return [];
        }
    }

    async addHistorico(entrada) {
        try {
            const novaEntrada = {
                tipo: entrada.tipo,
                jogo_id: entrada.jogo_id,
                dados: entrada.dados,
                timestamp: new Date().toISOString()
            };

            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('historico')
                    .insert(novaEntrada)
                    .select()
                    .single();
                    
                if (error) throw error;
                return data;
            } else {
                const historico = this.getLocalData('historico') || [];
                const entradaLocal = {
                    id: Date.now().toString(),
                    ...novaEntrada
                };
                historico.push(entradaLocal);
                this.saveLocalData('historico', historico);
                return entradaLocal;
            }
        } catch (error) {
            console.error('Erro ao adicionar histórico:', error);
            return null;
        }
    }

    // Configurações
    async getConfiguracoes() {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('configuracoes')
                    .select('valor')
                    .eq('chave', 'torneio_config')
                    .single();
                    
                if (error) throw error;
                return data?.valor || {};
            } else {
                console.log('📱 Modo offline: configurações padrão');
                return {};
            }
        } catch (error) {
            console.error('Erro ao buscar configurações:', error);
            return {};
        }
    }

    async updateConfiguracoes(novasConfiguracoes) {
        try {
            if (this.isOnline && this.supabase) {
                const { data, error } = await this.supabase
                    .from('configuracoes')
                    .update({ 
                        valor: novasConfiguracoes,
                        updated_at: new Date().toISOString()
                    })
                    .eq('chave', 'torneio_config')
                    .select()
                    .single();
                    
                if (error) throw error;
                return true;
            } else {
                return this.saveLocalData('configuracoes', novasConfiguracoes);
            }
        } catch (error) {
            console.error('Erro ao atualizar configurações:', error);
            return false;
        }
    }

    // Métodos de consulta avançada
    async getJogosPorCategoria(categoria) {
        const jogos = await this.getJogos();
        return jogos.filter(jogo => jogo.categoria === categoria);
    }

    async getJogosPorStatus(status) {
        const jogos = await this.getJogos();
        return jogos.filter(jogo => jogo.status === status);
    }

    async getJogadoresPorCategoria(categoria) {
        const jogadores = await this.getJogadores();
        return jogadores.filter(jogador => jogador.categoria === categoria && jogador.ativo);
    }

    // Métodos de backup e restauração
    async exportarDados() {
        try {
            const dados = {
                jogadores: await this.getJogadores(),
                categorias: await this.getCategorias(),
                jogos: await this.getJogos(),
                resultados: await this.getResultados(),
                historico: await this.getHistorico(),
                configuracoes: await this.getConfiguracoes(),
                dataExportacao: new Date().toISOString()
            };
            return JSON.stringify(dados, null, 2);
        } catch (error) {
            console.error('Erro ao exportar dados:', error);
            return null;
        }
    }

    async importarDados(dadosJson) {
        try {
            const dados = JSON.parse(dadosJson);
            
            // Implementar importação para Supabase
            console.log('Importação de dados ainda não implementada para Supabase');
            return false;
        } catch (error) {
            console.error('Erro ao importar dados:', error);
            return false;
        }
    }

    // Limpar todos os dados
    async limparTodosDados() {
        try {
            if (this.isOnline && this.supabase) {
                // Limpar tabelas do Supabase
                await this.supabase.from('resultados').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                await this.supabase.from('historico').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                await this.supabase.from('jogos').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                await this.supabase.from('jogadores').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                await this.supabase.from('categorias').delete().neq('id', '00000000-0000-0000-0000-000000000000');
            }
            
            // Limpar localStorage também
            Object.values(this.localBackup).forEach(key => {
                localStorage.removeItem(key);
            });
            
            console.log('✅ Todos os dados foram limpos');
            return true;
        } catch (error) {
            console.error('Erro ao limpar dados:', error);
            return false;
        }
    }

    // Status da conexão
    getStatus() {
        return {
            online: this.isOnline,
            supabaseConnected: !!this.supabase,
            hasLocalBackup: !!this.getLocalData('jogadores')
        };
    }
}

// Instância global do banco de dados
const db = new BadmintonDatabase();

// Exportar para uso em outros arquivos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = BadmintonDatabase;
}