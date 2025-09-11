// Script para limpar dados do localStorage
// Execute este script no console do navegador para limpar todos os dados locais

function limparLocalStorage() {
    console.log('Limpando dados do localStorage...');
    
    // Lista de chaves que podem conter dados antigos
    const chavesParaLimpar = [
        'badminton_jogadores',
        'badminton_jogos', 
        'badminton_resultados',
        'badminton_categorias',
        'jogadores',
        'jogos',
        'resultados',
        'categorias'
    ];
    
    let itensRemovidos = 0;
    
    chavesParaLimpar.forEach(chave => {
        if (localStorage.getItem(chave)) {
            localStorage.removeItem(chave);
            console.log(`✓ Removido: ${chave}`);
            itensRemovidos++;
        }
    });
    
    if (itensRemovidos === 0) {
        console.log('Nenhum dado encontrado no localStorage.');
    } else {
        console.log(`\n🎉 ${itensRemovidos} itens removidos do localStorage!`);
        console.log('Agora a aplicação usará apenas dados do Supabase.');
    }
    
    // Recarregar a página para garantir que os dados sejam carregados do Supabase
    if (confirm('Deseja recarregar a página para aplicar as mudanças?')) {
        window.location.reload();
    }
}

// Função para verificar o que existe no localStorage
function verificarLocalStorage() {
    console.log('=== VERIFICANDO LOCALSTORAGE ===');
    
    const chavesParaVerificar = [
        'badminton_jogadores',
        'badminton_jogos', 
        'badminton_resultados',
        'badminton_categorias',
        'jogadores',
        'jogos',
        'resultados',
        'categorias'
    ];
    
    let encontrados = 0;
    
    chavesParaVerificar.forEach(chave => {
        const dados = localStorage.getItem(chave);
        if (dados) {
            try {
                const parsed = JSON.parse(dados);
                console.log(`${chave}:`, Array.isArray(parsed) ? `${parsed.length} itens` : 'objeto', parsed);
                encontrados++;
            } catch (e) {
                console.log(`${chave}:`, 'dados inválidos', dados);
                encontrados++;
            }
        }
    });
    
    if (encontrados === 0) {
        console.log('Nenhum dado encontrado no localStorage.');
    }
}

console.log('=== SCRIPT DE LIMPEZA DO LOCALSTORAGE CARREGADO ===');
console.log('Comandos disponíveis:');
console.log('- verificarLocalStorage(): Mostra dados no localStorage');
console.log('- limparLocalStorage(): Remove todos os dados do localStorage');
console.log('\nPara verificar dados: verificarLocalStorage()');
console.log('Para limpar dados: limparLocalStorage()');