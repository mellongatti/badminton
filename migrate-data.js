// Script para migrar dados do localStorage para Supabase
// Execute este script no console do navegador para migrar os dados existentes

async function migrarDadosParaSupabase() {
    console.log('Iniciando migração de dados do localStorage para Supabase...');
    
    try {
        // Verificar se há dados no localStorage
        const jogadoresLocal = JSON.parse(localStorage.getItem('jogadores') || '[]');
        const jogosLocal = JSON.parse(localStorage.getItem('jogos') || '[]');
        const resultadosLocal = JSON.parse(localStorage.getItem('resultados') || '[]');
        const categoriasLocal = JSON.parse(localStorage.getItem('categorias') || '[]');
        
        console.log('Dados encontrados no localStorage:');
        console.log('- Jogadores:', jogadoresLocal.length);
        console.log('- Jogos:', jogosLocal.length);
        console.log('- Resultados:', resultadosLocal.length);
        console.log('- Categorias:', categoriasLocal.length);
        
        if (jogadoresLocal.length === 0 && jogosLocal.length === 0 && 
            resultadosLocal.length === 0 && categoriasLocal.length === 0) {
            console.log('Nenhum dado encontrado no localStorage para migrar.');
            return;
        }
        
        // Confirmar migração
        if (!confirm('Deseja migrar os dados do localStorage para o Supabase? Esta ação irá sobrescrever dados existentes no banco.')) {
            console.log('Migração cancelada pelo usuário.');
            return;
        }
        
        let sucessos = 0;
        let erros = 0;
        
        // Migrar categorias primeiro (dependência)
        console.log('\nMigrando categorias...');
        for (const categoria of categoriasLocal) {
            try {
                const sucesso = await db.addCategoria(categoria);
                if (sucesso) {
                    sucessos++;
                    console.log(`✓ Categoria migrada: ${categoria.nome}`);
                } else {
                    erros++;
                    console.log(`✗ Erro ao migrar categoria: ${categoria.nome}`);
                }
            } catch (error) {
                erros++;
                console.log(`✗ Erro ao migrar categoria ${categoria.nome}:`, error);
            }
        }
        
        // Migrar jogadores
        console.log('\nMigrando jogadores...');
        for (const jogador of jogadoresLocal) {
            try {
                const sucesso = await db.addJogador(jogador);
                if (sucesso) {
                    sucessos++;
                    console.log(`✓ Jogador migrado: ${jogador.nome}`);
                } else {
                    erros++;
                    console.log(`✗ Erro ao migrar jogador: ${jogador.nome}`);
                }
            } catch (error) {
                erros++;
                console.log(`✗ Erro ao migrar jogador ${jogador.nome}:`, error);
            }
        }
        
        // Migrar jogos
        console.log('\nMigrando jogos...');
        for (const jogo of jogosLocal) {
            try {
                const sucesso = await db.addJogo(jogo);
                if (sucesso) {
                    sucessos++;
                    console.log(`✓ Jogo migrado: ${jogo.jogador1Nome} vs ${jogo.jogador2Nome}`);
                } else {
                    erros++;
                    console.log(`✗ Erro ao migrar jogo: ${jogo.jogador1Nome} vs ${jogo.jogador2Nome}`);
                }
            } catch (error) {
                erros++;
                console.log(`✗ Erro ao migrar jogo ${jogo.jogador1Nome} vs ${jogo.jogador2Nome}:`, error);
            }
        }
        
        // Migrar resultados
        console.log('\nMigrando resultados...');
        for (const resultado of resultadosLocal) {
            try {
                const sucesso = await db.addResultado(resultado);
                if (sucesso) {
                    sucessos++;
                    console.log(`✓ Resultado migrado: ${resultado.jogador1Nome} vs ${resultado.jogador2Nome}`);
                } else {
                    erros++;
                    console.log(`✗ Erro ao migrar resultado: ${resultado.jogador1Nome} vs ${resultado.jogador2Nome}`);
                }
            } catch (error) {
                erros++;
                console.log(`✗ Erro ao migrar resultado ${resultado.jogador1Nome} vs ${resultado.jogador2Nome}:`, error);
            }
        }
        
        console.log('\n=== RESUMO DA MIGRAÇÃO ===');
        console.log(`✓ Sucessos: ${sucessos}`);
        console.log(`✗ Erros: ${erros}`);
        console.log(`Total de itens processados: ${sucessos + erros}`);
        
        if (erros === 0) {
            console.log('\n🎉 Migração concluída com sucesso!');
            
            // Perguntar se deseja limpar localStorage
            if (confirm('Migração concluída! Deseja limpar os dados do localStorage?')) {
                localStorage.removeItem('jogadores');
                localStorage.removeItem('jogos');
                localStorage.removeItem('resultados');
                localStorage.removeItem('categorias');
                console.log('✓ localStorage limpo.');
            }
            
            // Sincronizar dados
            await sincronizarDados();
            console.log('✓ Dados sincronizados.');
            
        } else {
            console.log('\n⚠️ Migração concluída com alguns erros. Verifique os logs acima.');
        }
        
    } catch (error) {
        console.error('Erro durante a migração:', error);
    }
}

// Função para verificar dados no localStorage
function verificarDadosLocalStorage() {
    const jogadores = JSON.parse(localStorage.getItem('jogadores') || '[]');
    const jogos = JSON.parse(localStorage.getItem('jogos') || '[]');
    const resultados = JSON.parse(localStorage.getItem('resultados') || '[]');
    const categorias = JSON.parse(localStorage.getItem('categorias') || '[]');
    
    console.log('=== DADOS NO LOCALSTORAGE ===');
    console.log('Jogadores:', jogadores.length, jogadores);
    console.log('Jogos:', jogos.length, jogos);
    console.log('Resultados:', resultados.length, resultados);
    console.log('Categorias:', categorias.length, categorias);
}

// Função para verificar dados no Supabase
async function verificarDadosSupabase() {
    try {
        const jogadores = await db.getJogadores();
        const jogos = await db.getJogos();
        const resultados = await db.getResultados();
        const categorias = await db.getCategorias();
        
        console.log('=== DADOS NO SUPABASE ===');
        console.log('Jogadores:', jogadores.length, jogadores);
        console.log('Jogos:', jogos.length, jogos);
        console.log('Resultados:', resultados.length, resultados);
        console.log('Categorias:', categorias.length, categorias);
    } catch (error) {
        console.error('Erro ao verificar dados no Supabase:', error);
    }
}

console.log('=== SCRIPT DE MIGRAÇÃO CARREGADO ===');
console.log('Comandos disponíveis:');
console.log('- verificarDadosLocalStorage(): Mostra dados no localStorage');
console.log('- verificarDadosSupabase(): Mostra dados no Supabase');
console.log('- migrarDadosParaSupabase(): Inicia a migração');
console.log('\nPara iniciar a migração, execute: migrarDadosParaSupabase()');