// Configuração do Supabase para o projeto de Badminton
// Este arquivo contém as configurações de conexão com o banco de dados Supabase

// Importar a biblioteca do Supabase via CDN
// Adicione esta linha no HTML: <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>

class SupabaseConfig {
    constructor() {
        this.supabaseUrl = 'https://swrirrtlraudksgoknxh.supabase.co';
        this.supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN3cmlycnRscmF1ZGtzZ29rbnhoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc2MDg2NjYsImV4cCI6MjA3MzE4NDY2Nn0.IhVzFXJH51LrRroeChnBgfU9xIgxdA0M3JLL0zbLztQ';
        
        // Inicializar cliente Supabase
        this.supabase = null;
        this.initializeSupabase();
    }

    initializeSupabase() {
        try {
            // Verificar se a biblioteca Supabase está carregada
            if (typeof window !== 'undefined' && window.supabase) {
                this.supabase = window.supabase.createClient(this.supabaseUrl, this.supabaseKey);
                console.log('✅ Supabase conectado com sucesso!');
            } else {
                console.error('❌ Biblioteca Supabase não encontrada. Certifique-se de incluir o script no HTML.');
            }
        } catch (error) {
            console.error('❌ Erro ao conectar com Supabase:', error);
        }
    }

    // Getter para acessar o cliente Supabase
    getClient() {
        return this.supabase;
    }

    // Verificar se a conexão está ativa
    isConnected() {
        return this.supabase !== null;
    }

    // Testar conexão
    async testConnection() {
        try {
            if (!this.supabase) {
                throw new Error('Cliente Supabase não inicializado');
            }
            
            // Fazer uma consulta simples para testar a conexão
            const { data, error } = await this.supabase
                .from('jogadores')
                .select('count')
                .limit(1);
            
            if (error && error.code !== 'PGRST116') { // PGRST116 = tabela não existe (ok para primeiro uso)
                throw error;
            }
            
            console.log('✅ Conexão com Supabase testada com sucesso!');
            return true;
        } catch (error) {
            console.error('❌ Erro ao testar conexão:', error);
            return false;
        }
    }
}

// Instância global da configuração
const supabaseConfig = new SupabaseConfig();

// Exportar para uso em outros arquivos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SupabaseConfig;
}