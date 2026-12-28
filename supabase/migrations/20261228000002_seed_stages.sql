-- 10단계 정적 스테이지 메타 & 정답 배치 시드
INSERT INTO public.stages (id, title, difficulty, mode, piece_ids, max_wrong_guesses, is_published)
VALUES
  (1, '새벽의 첫 빛', 'easy', 'basic', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle'], 3, true),
  (2, '고요한 회랑', 'easy', 'basic', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle'], 3, true),
  (3, '빛이 머무는 창', 'easy', 'basic', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle'], 3, true),
  (4, '색이 섞이는 오후', 'medium', 'basic', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle'], 3, true),
  (5, '얽힌 빛줄기', 'medium', 'basic', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle'], 3, true),
  (6, '보라빛 미로', 'medium', 'basic', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle'], 3, true),
  (7, '투명한 프리즘의 회랑', 'hard', 'crystal', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle','crystal'], 3, true),
  (8, '그림자가 삼킨 창', 'hard', 'obsidian', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle','obsidian'], 3, true),
  (9, '크리스탈의 심연', 'hard', 'crystal', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle','crystal'], 3, true),
  (10, '대성당의 마지막 설계도', 'hard', 'both', ARRAY['ruby','amber','sapphire','opal-square','opal-triangle','crystal','obsidian'], 3, true)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  difficulty = EXCLUDED.difficulty,
  mode = EXCLUDED.mode,
  piece_ids = EXCLUDED.piece_ids,
  max_wrong_guesses = EXCLUDED.max_wrong_guesses,
  is_published = EXCLUDED.is_published;

INSERT INTO public.stage_solutions (stage_id, pieces, metrics)
VALUES
  (1,
   '[{"pieceId":"ruby","x":3,"y":6,"rot":2,"flip":true},{"pieceId":"amber","x":6,"y":5,"rot":1,"flip":false},{"pieceId":"sapphire","x":1,"y":2,"rot":1,"flip":true},{"pieceId":"opal-square","x":7,"y":3,"rot":3,"flip":false},{"pieceId":"opal-triangle","x":5,"y":2,"rot":3,"flip":false}]'::jsonb,
   '{"maxBounces":2,"avgBounces":0.78,"mixedColorPorts":0,"absorbedPorts":0}'::jsonb),
  (2,
   '[{"pieceId":"ruby","x":3,"y":3,"rot":2,"flip":true},{"pieceId":"amber","x":5,"y":2,"rot":2,"flip":false},{"pieceId":"sapphire","x":5,"y":5,"rot":2,"flip":false},{"pieceId":"opal-square","x":8,"y":1,"rot":2,"flip":false},{"pieceId":"opal-triangle","x":2,"y":0,"rot":3,"flip":true}]'::jsonb,
   '{"maxBounces":2,"avgBounces":0.89,"mixedColorPorts":2,"absorbedPorts":0}'::jsonb),
  (3,
   '[{"pieceId":"ruby","x":5,"y":7,"rot":2,"flip":true},{"pieceId":"amber","x":3,"y":5,"rot":1,"flip":false},{"pieceId":"sapphire","x":8,"y":3,"rot":3,"flip":false},{"pieceId":"opal-square","x":4,"y":0,"rot":1,"flip":false},{"pieceId":"opal-triangle","x":4,"y":2,"rot":1,"flip":true}]'::jsonb,
   '{"maxBounces":2,"avgBounces":1.0,"mixedColorPorts":2,"absorbedPorts":0}'::jsonb),
  (4,
   '[{"pieceId":"ruby","x":2,"y":4,"rot":3,"flip":false},{"pieceId":"amber","x":1,"y":1,"rot":3,"flip":false},{"pieceId":"sapphire","x":3,"y":4,"rot":0,"flip":true},{"pieceId":"opal-square","x":3,"y":0,"rot":1,"flip":true},{"pieceId":"opal-triangle","x":4,"y":1,"rot":0,"flip":false}]'::jsonb,
   '{"maxBounces":4,"avgBounces":1.0,"mixedColorPorts":4,"absorbedPorts":0}'::jsonb),
  (5,
   '[{"pieceId":"ruby","x":5,"y":4,"rot":3,"flip":false},{"pieceId":"amber","x":3,"y":1,"rot":2,"flip":false},{"pieceId":"sapphire","x":7,"y":2,"rot":3,"flip":false},{"pieceId":"opal-square","x":0,"y":4,"rot":3,"flip":true},{"pieceId":"opal-triangle","x":1,"y":6,"rot":2,"flip":true}]'::jsonb,
   '{"maxBounces":3,"avgBounces":1.11,"mixedColorPorts":6,"absorbedPorts":0}'::jsonb),
  (6,
   '[{"pieceId":"ruby","x":6,"y":1,"rot":0,"flip":true},{"pieceId":"amber","x":2,"y":3,"rot":3,"flip":false},{"pieceId":"sapphire","x":0,"y":0,"rot":3,"flip":false},{"pieceId":"opal-square","x":7,"y":6,"rot":1,"flip":true},{"pieceId":"opal-triangle","x":4,"y":4,"rot":1,"flip":false}]'::jsonb,
   '{"maxBounces":3,"avgBounces":1.22,"mixedColorPorts":6,"absorbedPorts":0}'::jsonb),
  (7,
   '[{"pieceId":"ruby","x":1,"y":2,"rot":0,"flip":true},{"pieceId":"amber","x":6,"y":2,"rot":2,"flip":true},{"pieceId":"sapphire","x":0,"y":3,"rot":0,"flip":false},{"pieceId":"opal-square","x":3,"y":5,"rot":3,"flip":true},{"pieceId":"opal-triangle","x":5,"y":4,"rot":3,"flip":false},{"pieceId":"crystal","x":6,"y":4,"rot":0,"flip":false}]'::jsonb,
   '{"maxBounces":3,"avgBounces":1.28,"mixedColorPorts":6,"absorbedPorts":0}'::jsonb),
  (8,
   '[{"pieceId":"ruby","x":0,"y":3,"rot":3,"flip":false},{"pieceId":"amber","x":2,"y":0,"rot":2,"flip":true},{"pieceId":"sapphire","x":4,"y":3,"rot":0,"flip":false},{"pieceId":"opal-square","x":1,"y":2,"rot":1,"flip":false},{"pieceId":"opal-triangle","x":4,"y":0,"rot":2,"flip":false},{"pieceId":"obsidian","x":5,"y":6,"rot":3,"flip":true}]'::jsonb,
   '{"maxBounces":7,"avgBounces":1.31,"mixedColorPorts":9,"absorbedPorts":5}'::jsonb),
  (9,
   '[{"pieceId":"ruby","x":5,"y":6,"rot":0,"flip":true},{"pieceId":"amber","x":0,"y":6,"rot":2,"flip":true},{"pieceId":"sapphire","x":5,"y":2,"rot":3,"flip":false},{"pieceId":"opal-square","x":2,"y":1,"rot":0,"flip":true},{"pieceId":"opal-triangle","x":0,"y":4,"rot":2,"flip":false},{"pieceId":"crystal","x":8,"y":5,"rot":1,"flip":false}]'::jsonb,
   '{"maxBounces":5,"avgBounces":1.39,"mixedColorPorts":8,"absorbedPorts":0}'::jsonb),
  (10,
   '[{"pieceId":"ruby","x":3,"y":6,"rot":2,"flip":false},{"pieceId":"amber","x":8,"y":6,"rot":0,"flip":true},{"pieceId":"sapphire","x":1,"y":3,"rot":1,"flip":true},{"pieceId":"opal-square","x":4,"y":0,"rot":1,"flip":true},{"pieceId":"opal-triangle","x":8,"y":2,"rot":1,"flip":true},{"pieceId":"crystal","x":2,"y":0,"rot":2,"flip":false},{"pieceId":"obsidian","x":6,"y":2,"rot":0,"flip":false}]'::jsonb,
   '{"maxBounces":7,"avgBounces":1.47,"mixedColorPorts":6,"absorbedPorts":6}'::jsonb)
ON CONFLICT (stage_id) DO UPDATE SET
  pieces = EXCLUDED.pieces,
  metrics = EXCLUDED.metrics;
