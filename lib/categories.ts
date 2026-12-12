import type { AuditCategory } from '@/types/audit';
export const CATEGORY_LABELS: Record<AuditCategory, string> = {
  statement_clarity: 'Statement Clarity',
  constraints_complexity: 'Constraints & Complexity',
  sample_correctness: 'Sample Correctness',
  editorial_quality: 'Editorial Quality',
  edge_case_coverage: 'Edge-Case Coverage',
  test_coverage: 'Test Coverage',
  difficulty_calibration: 'Difficulty Calibration',
  unintended_solutions: 'Unintended Solution Paths',
};
