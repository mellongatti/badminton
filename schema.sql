-- Schema para aplicação de badminton no Supabase
-- Execute este script no SQL Editor do Supabase

-- Tabela de categorias
CREATE TABLE IF NOT EXISTS categorias (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome VARCHAR(100) NOT NULL UNIQUE,
    descricao TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de jogadores
CREATE TABLE IF NOT EXISTS jogadores (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    categoria_id UUID REFERENCES categorias(id) ON DELETE SET NULL,
    pontos INTEGER DEFAULT 0,
    vitorias INTEGER DEFAULT 0,
    derrotas INTEGER DEFAULT 0,
    jogos_totais INTEGER DEFAULT 0,
    ativo BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de jogos
CREATE TABLE IF NOT EXISTS jogos (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    jogador1_id UUID REFERENCES jogadores(id) ON DELETE CASCADE,
    jogador2_id UUID REFERENCES jogadores(id) ON DELETE CASCADE,
    jogador1_nome VARCHAR(255) NOT NULL,
    jogador2_nome VARCHAR(255) NOT NULL,
    categoria_id UUID REFERENCES categorias(id) ON DELETE SET NULL,
    categoria_nome VARCHAR(100),
    data_jogo DATE NOT NULL,
    hora_jogo TIME,
    local VARCHAR(255),
    status VARCHAR(50) DEFAULT 'agendado', -- agendado, em_andamento, finalizado, cancelado
    observacoes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT diferentes_jogadores CHECK (jogador1_id != jogador2_id)
);

-- Tabela de resultados
CREATE TABLE IF NOT EXISTS resultados (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    jogo_id UUID REFERENCES jogos(id) ON DELETE CASCADE,
    jogador1_id UUID REFERENCES jogadores(id) ON DELETE CASCADE,
    jogador2_id UUID REFERENCES jogadores(id) ON DELETE CASCADE,
    jogador1_nome VARCHAR(255) NOT NULL,
    jogador2_nome VARCHAR(255) NOT NULL,
    categoria_id UUID REFERENCES categorias(id) ON DELETE SET NULL,
    categoria_nome VARCHAR(100),
    placar_jogador1 INTEGER NOT NULL DEFAULT 0,
    placar_jogador2 INTEGER NOT NULL DEFAULT 0,
    vencedor_id UUID REFERENCES jogadores(id) ON DELETE SET NULL,
    vencedor_nome VARCHAR(255),
    data_resultado TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sets JSONB, -- Para armazenar detalhes dos sets
    duracao_minutos INTEGER,
    observacoes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para melhor performance
CREATE INDEX IF NOT EXISTS idx_jogadores_categoria ON jogadores(categoria_id);
CREATE INDEX IF NOT EXISTS idx_jogadores_pontos ON jogadores(pontos DESC);
CREATE INDEX IF NOT EXISTS idx_jogadores_ativo ON jogadores(ativo);

CREATE INDEX IF NOT EXISTS idx_jogos_jogador1 ON jogos(jogador1_id);
CREATE INDEX IF NOT EXISTS idx_jogos_jogador2 ON jogos(jogador2_id);
CREATE INDEX IF NOT EXISTS idx_jogos_categoria ON jogos(categoria_id);
CREATE INDEX IF NOT EXISTS idx_jogos_data ON jogos(data_jogo);
CREATE INDEX IF NOT EXISTS idx_jogos_status ON jogos(status);

CREATE INDEX IF NOT EXISTS idx_resultados_jogo ON resultados(jogo_id);
CREATE INDEX IF NOT EXISTS idx_resultados_jogador1 ON resultados(jogador1_id);
CREATE INDEX IF NOT EXISTS idx_resultados_jogador2 ON resultados(jogador2_id);
CREATE INDEX IF NOT EXISTS idx_resultados_vencedor ON resultados(vencedor_id);
CREATE INDEX IF NOT EXISTS idx_resultados_categoria ON resultados(categoria_id);
CREATE INDEX IF NOT EXISTS idx_resultados_data ON resultados(data_resultado);

-- Triggers para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_categorias_updated_at BEFORE UPDATE ON categorias
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_jogadores_updated_at BEFORE UPDATE ON jogadores
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_jogos_updated_at BEFORE UPDATE ON jogos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_resultados_updated_at BEFORE UPDATE ON resultados
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Função para atualizar estatísticas do jogador
CREATE OR REPLACE FUNCTION atualizar_estatisticas_jogador(jogador_uuid UUID)
RETURNS VOID AS $$
DECLARE
    total_vitorias INTEGER;
    total_derrotas INTEGER;
    total_jogos INTEGER;
    total_pontos INTEGER;
BEGIN
    -- Contar vitórias
    SELECT COUNT(*) INTO total_vitorias
    FROM resultados
    WHERE vencedor_id = jogador_uuid;
    
    -- Contar derrotas (jogos onde participou mas não venceu)
    SELECT COUNT(*) INTO total_derrotas
    FROM resultados
    WHERE (jogador1_id = jogador_uuid OR jogador2_id = jogador_uuid)
    AND vencedor_id != jogador_uuid;
    
    -- Total de jogos
    total_jogos := total_vitorias + total_derrotas;
    
    -- Calcular pontos (3 pontos por vitória, 1 ponto por derrota)
    total_pontos := (total_vitorias * 3) + (total_derrotas * 1);
    
    -- Atualizar jogador
    UPDATE jogadores
    SET 
        vitorias = total_vitorias,
        derrotas = total_derrotas,
        jogos_totais = total_jogos,
        pontos = total_pontos,
        updated_at = NOW()
    WHERE id = jogador_uuid;
END;
$$ LANGUAGE plpgsql;

-- Trigger para atualizar estatísticas automaticamente quando um resultado é inserido/atualizado
CREATE OR REPLACE FUNCTION trigger_atualizar_estatisticas()
RETURNS TRIGGER AS $$
BEGIN
    -- Atualizar estatísticas dos dois jogadores
    PERFORM atualizar_estatisticas_jogador(NEW.jogador1_id);
    PERFORM atualizar_estatisticas_jogador(NEW.jogador2_id);
    
    -- Se for uma atualização, também atualizar os jogadores antigos
    IF TG_OP = 'UPDATE' THEN
        IF OLD.jogador1_id != NEW.jogador1_id THEN
            PERFORM atualizar_estatisticas_jogador(OLD.jogador1_id);
        END IF;
        IF OLD.jogador2_id != NEW.jogador2_id THEN
            PERFORM atualizar_estatisticas_jogador(OLD.jogador2_id);
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_resultados_estatisticas
    AFTER INSERT OR UPDATE ON resultados
    FOR EACH ROW EXECUTE FUNCTION trigger_atualizar_estatisticas();

-- Trigger para atualizar estatísticas quando um resultado é deletado
CREATE OR REPLACE FUNCTION trigger_atualizar_estatisticas_delete()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM atualizar_estatisticas_jogador(OLD.jogador1_id);
    PERFORM atualizar_estatisticas_jogador(OLD.jogador2_id);
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_resultados_estatisticas_delete
    AFTER DELETE ON resultados
    FOR EACH ROW EXECUTE FUNCTION trigger_atualizar_estatisticas_delete();

-- Habilitar RLS (Row Level Security) para segurança
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE jogadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE jogos ENABLE ROW LEVEL SECURITY;
ALTER TABLE resultados ENABLE ROW LEVEL SECURITY;

-- Políticas básicas (permitir tudo por enquanto - ajustar conforme necessário)
CREATE POLICY "Permitir tudo em categorias" ON categorias FOR ALL USING (true);
CREATE POLICY "Permitir tudo em jogadores" ON jogadores FOR ALL USING (true);
CREATE POLICY "Permitir tudo em jogos" ON jogos FOR ALL USING (true);
CREATE POLICY "Permitir tudo em resultados" ON resultados FOR ALL USING (true);

-- Comentários nas tabelas
COMMENT ON TABLE categorias IS 'Categorias de jogadores (ex: Iniciante, Intermediário, Avançado)';
COMMENT ON TABLE jogadores IS 'Jogadores cadastrados no sistema';
COMMENT ON TABLE jogos IS 'Jogos agendados ou em andamento';
COMMENT ON TABLE resultados IS 'Resultados dos jogos finalizados';

COMMENT ON COLUMN jogadores.pontos IS 'Pontuação total do jogador (3 pontos por vitória, 1 por derrota)';
COMMENT ON COLUMN jogos.status IS 'Status do jogo: agendado, em_andamento, finalizado, cancelado';
COMMENT ON COLUMN resultados.sets IS 'Detalhes dos sets em formato JSON';

-- Inserir algumas categorias padrão (opcional)
INSERT INTO categorias (nome, descricao) VALUES 
('Iniciante', 'Jogadores iniciantes'),
('Intermediário', 'Jogadores com experiência intermediária'),
('Avançado', 'Jogadores experientes'),
('Profissional', 'Jogadores de nível profissional')
ON CONFLICT (nome) DO NOTHING;

-- Mensagem de sucesso
SELECT 'Schema criado com sucesso! Tabelas: categorias, jogadores, jogos, resultados' AS status;