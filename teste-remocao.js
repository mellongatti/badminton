// Script para testar e corrigir a função de remoção
// Execute no console do navegador

// Função para testar remoção com um ID específico
async function testarRemocao() {
    console.log('🧪 Testando função de remoção...');
    
    try {
        // Buscar jogadores
        const jogadores = await db.getJogadores();
        console.log('Jogadores encontrados:', jogadores.length);
        
        if (jogadores.length > 0) {
            const primeiroJogador = jogadores[0];
            console.log('Primeiro jogador:', primeiroJogador);
            console.log('ID do jogador:', primeiroJogador.id);
            console.log('Tipo do ID:', typeof primeiroJogador.id);
            
            // Testar se a função removerJogador existe
            if (typeof removerJogador === 'function') {
                console.log('✅ Função removerJogador existe');
                console.log('Para testar, execute: removerJogador("' + primeiroJogador.id + '")');
            } else {
                console.log('❌ Função removerJogador não encontrada');
            }
        } else {
            console.log('❌ Nenhum jogador encontrado');
        }
    } catch (error) {
        console.error('❌ Erro ao testar:', error);
    }
}

// Função para verificar dados (substitui a verificarSupabase)
async function verificarDados() {
    console.log('🔍 Verificando dados no Supabase...');
    
    try {
        const jogadores = await db.getJogadores();
        const jogos = await db.getJogos();
        const resultados = await db.getResultados();
        const categorias = await db.getCategorias();
        
        console.log('=== DADOS NO SUPABASE ===');
        console.log(`👥 Jogadores: ${jogadores.length}`);
        console.log(`🏸 Jogos: ${jogos.length}`);
        console.log(`📊 Resultados: ${resultados.length}`);
        console.log(`📂 Categorias: ${categorias.length}`);
        
        if (jogadores.length > 0) {
            console.log('\n👥 Jogadores encontrados:');
            jogadores.forEach(j => console.log(`  - ID: ${j.id}, Nome: ${j.nome} (${j.categoria})`));
        }
        
        return jogadores;
    } catch (error) {
        console.error('❌ Erro ao verificar dados:', error);
    }
}

console.log('=== SCRIPT DE TESTE DE REMOÇÃO CARREGADO ===');
console.log('Comandos disponíveis:');
console.log('- verificarDados(): Mostra dados no Supabase');
console.log('- testarRemocao(): Testa a função de remoção');
console.log('\nPara começar: verificarDados()');