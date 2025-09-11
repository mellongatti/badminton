// Script de diagnóstico para investigar jogos que não existem na aba RESULTADOS

// Função para verificar dados completos
async function diagnosticarResultados() {
    console.log('🔍 DIAGNÓSTICO DA ABA RESULTADOS');
    console.log('================================');
    
    try {
        // Buscar todos os dados
        const jogadores = await db.getJogadores();
        const jogos = await db.getJogos();
        const resultados = await db.getResultados();
        
        console.log('📊 DADOS ENCONTRADOS:');
        console.log(`👥 Jogadores: ${jogadores.length}`);
        console.log(`🏸 Jogos: ${jogos.length}`);
        console.log(`📋 Resultados: ${resultados.length}`);
        
        // Verificar jogadores
        console.log('\n👥 JOGADORES CADASTRADOS:');
        jogadores.forEach(j => {
            console.log(`  ID: ${j.id} | Nome: ${j.nome} | Categoria: ${j.categoria}`);
        });
        
        // Verificar jogos
        console.log('\n🏸 JOGOS CADASTRADOS:');
        jogos.forEach(j => {
            console.log(`  ID: ${j.id} | ${j.jogador1Nome} vs ${j.jogador2Nome} | Categoria: ${j.categoria}`);
            console.log(`    Jogador1ID: ${j.jogador1Id} | Jogador2ID: ${j.jogador2Id}`);
        });
        
        // Verificar jogos órfãos
        console.log('\n🔍 VERIFICANDO JOGOS ÓRFÃOS:');
        const jogadoresIds = new Set(jogadores.map(j => j.id));
        const jogosOrfaos = jogos.filter(jogo => 
            !jogadoresIds.has(jogo.jogador1Id) || !jogadoresIds.has(jogo.jogador2Id)
        );
        
        if (jogosOrfaos.length > 0) {
            console.log('⚠️ JOGOS ÓRFÃOS ENCONTRADOS:');
            jogosOrfaos.forEach(jogo => {
                console.log(`  Jogo ID: ${jogo.id}`);
                console.log(`  ${jogo.jogador1Nome} (ID: ${jogo.jogador1Id}) vs ${jogo.jogador2Nome} (ID: ${jogo.jogador2Id})`);
                console.log(`  Jogador1 existe: ${jogadoresIds.has(jogo.jogador1Id)}`);
                console.log(`  Jogador2 existe: ${jogadoresIds.has(jogo.jogador2Id)}`);
            });
        } else {
            console.log('✅ Nenhum jogo órfão encontrado');
        }
        
        // Verificar resultados
        console.log('\n📋 RESULTADOS CADASTRADOS:');
        resultados.forEach(r => {
            console.log(`  ID: ${r.id} | ${r.jogador1Nome} vs ${r.jogador2Nome}`);
            console.log(`    JogoID: ${r.jogoId} | Vencedor: ${r.vencedorNome}`);
        });
        
        // Verificar resultados órfãos
        console.log('\n🔍 VERIFICANDO RESULTADOS ÓRFÃOS:');
        const jogosIds = new Set(jogos.map(j => j.id));
        const resultadosOrfaos = resultados.filter(resultado => 
            !jogosIds.has(resultado.jogoId)
        );
        
        if (resultadosOrfaos.length > 0) {
            console.log('⚠️ RESULTADOS ÓRFÃOS ENCONTRADOS:');
            resultadosOrfaos.forEach(resultado => {
                console.log(`  Resultado ID: ${resultado.id}`);
                console.log(`  JogoID: ${resultado.jogoId} (jogo não existe mais)`);
                console.log(`  ${resultado.jogador1Nome} vs ${resultado.jogador2Nome}`);
            });
        } else {
            console.log('✅ Nenhum resultado órfão encontrado');
        }
        
        // Verificar inconsistências de tipos de ID
        console.log('\n🔍 VERIFICANDO TIPOS DE ID:');
        jogos.forEach(jogo => {
            console.log(`Jogo ${jogo.id}: jogador1Id tipo ${typeof jogo.jogador1Id}, jogador2Id tipo ${typeof jogo.jogador2Id}`);
        });
        
        jogadores.forEach(jogador => {
            console.log(`Jogador ${jogador.nome}: id tipo ${typeof jogador.id}`);
        });
        
    } catch (error) {
        console.error('❌ Erro no diagnóstico:', error);
    }
}

// Função para limpar dados órfãos manualmente
async function limparDadosOrfaos() {
    console.log('🧹 LIMPANDO DADOS ÓRFÃOS...');
    
    try {
        const jogadores = await db.getJogadores();
        const jogos = await db.getJogos();
        const resultados = await db.getResultados();
        
        const jogadoresIds = new Set(jogadores.map(j => j.id));
        const jogosIds = new Set(jogos.map(j => j.id));
        
        // Remover jogos órfãos
        const jogosOrfaos = jogos.filter(jogo => 
            !jogadoresIds.has(jogo.jogador1Id) || !jogadoresIds.has(jogo.jogador2Id)
        );
        
        for (const jogo of jogosOrfaos) {
            console.log(`Removendo jogo órfão: ${jogo.jogador1Nome} vs ${jogo.jogador2Nome}`);
            await db.removeJogo(jogo.id);
        }
        
        // Remover resultados órfãos
        const resultadosOrfaos = resultados.filter(resultado => 
            !jogosIds.has(resultado.jogoId)
        );
        
        for (const resultado of resultadosOrfaos) {
            console.log(`Removendo resultado órfão: ${resultado.jogador1Nome} vs ${resultado.jogador2Nome}`);
            await db.removeResultado(resultado.id);
        }
        
        console.log(`✅ Limpeza concluída: ${jogosOrfaos.length} jogos e ${resultadosOrfaos.length} resultados removidos`);
        
        // Sincronizar dados
        await sincronizarDados();
        
    } catch (error) {
        console.error('❌ Erro na limpeza:', error);
    }
}

// Função para testar a função atualizarJogosPendentes
async function testarAtualizacaoResultados() {
    console.log('🧪 TESTANDO ATUALIZAÇÃO DE RESULTADOS...');
    
    try {
        // Simular a lógica da função atualizarJogosPendentes
        const jogosDB = await db.getJogos();
        const resultadosDB = await db.getResultados();
        
        console.log('Dados antes da filtragem:');
        console.log(`Jogos: ${jogosDB.length}`);
        console.log(`Resultados: ${resultadosDB.length}`);
        
        let jogosPendentes = jogosDB.filter(jogo => 
            !resultadosDB.some(r => r.jogoId === jogo.id)
        );
        
        let jogosFinalizados = resultadosDB.slice();
        
        console.log('Dados após filtragem:');
        console.log(`Jogos pendentes: ${jogosPendentes.length}`);
        console.log(`Jogos finalizados: ${jogosFinalizados.length}`);
        
        console.log('\nJogos pendentes:');
        jogosPendentes.forEach(jogo => {
            console.log(`  ${jogo.jogador1Nome} vs ${jogo.jogador2Nome} (ID: ${jogo.id})`);
        });
        
        console.log('\nJogos finalizados:');
        jogosFinalizados.forEach(resultado => {
            console.log(`  ${resultado.jogador1Nome} vs ${resultado.jogador2Nome} (JogoID: ${resultado.jogoId})`);
        });
        
    } catch (error) {
        console.error('❌ Erro no teste:', error);
    }
}

console.log('📋 Script de diagnóstico carregado!');
console.log('Execute: diagnosticarResultados() para verificar os dados');
console.log('Execute: limparDadosOrfaos() para limpar dados órfãos');
console.log('Execute: testarAtualizacaoResultados() para testar a lógica de exibição');