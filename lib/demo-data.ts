import { AuditReport, ProblemInput } from '@/types/audit';

export interface DemoProblemPreset {
  id: string;
  badge: string;
  shortDescription: string;
  problem: ProblemInput;
  curatedReport?: Partial<AuditReport>;
}

export const DEMO_PROBLEMS: DemoProblemPreset[] = [
  {
    id: 'demo-broken-array-sum',
    badge: 'Demo 1 • Overflow + Sample Mismatch',
    shortDescription:
      'Large array (n=10^5, a_i <= 10^9) with a 32-bit C++ accumulator and an incorrect sample output.',
    problem: {
      title: 'Subarray Resource Sum',
      statement:
        'You are given an array A of N integers representing resource allocations. Compute and print the total sum of all elements in the array.',
      inputFormat:
        'The first line contains a single integer N (1 <= N <= 10^5).\nThe second line contains N space-separated integers A_1, A_2, ..., A_N (1 <= A_i <= 10^9).',
      outputFormat: 'Print a single integer — the sum of all elements of the array.',
      constraints: '1 <= N <= 10^5\n1 <= A_i <= 10^9',
      timeLimitMs: 1000,
      memoryLimitMb: 256,
      proposedDifficulty: 800,
      intendedAlgorithm: 'Linear scan accumulation',
      expectedTimeComplexity: 'O(n)',
      expectedSpaceComplexity: 'O(1)',
      programmingLanguage: 'cpp',
      referenceSolution: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    int sum = 0;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        sum += x;
    }
    cout << sum << "\\n";
    return 0;
}`,
      editorial: 'Iterate through the array and maintain a running sum.',
      testGenerationInfo: 'Random arrays of size up to 1000 with small values.',
      problemFamily: 'array_sum',
      maxN: 100000,
      testCasesCount: 1,
      maxElementValue: 1000000000,
      minElementValue: 1,
      samples: [
        {
          id: 'sample-1',
          input: '4\n10 20 30 40',
          expectedOutput: '100',
          explanation: '10 + 20 + 30 + 40 = 100.',
        },
        {
          id: 'sample-2',
          input: '3\n1000000000 1000000000 1000000000',
          expectedOutput: '2999999999',
          explanation: 'Sum of three 10^9 values.',
        },
      ],
    },
  },
  {
    id: 'demo-inefficient-pair-search',
    badge: 'Demo 2 • Complexity Bottleneck',
    shortDescription:
      'n = 200,000 with an O(n^2) intended solution, 1000ms time limit, and weak random test cases.',
    problem: {
      title: 'Target Pair Existence',
      statement:
        'Given an array of N integers and a target integer K, determine if there exist two distinct indices i and j such that A_i + A_j = K. Print YES if such a pair exists, otherwise print NO.',
      inputFormat:
        'First line: N and K.\nSecond line: N integers A_1, ..., A_N.',
      outputFormat: 'Print YES or NO.',
      constraints: '2 <= N <= 2 * 10^5\n-10^9 <= A_i, K <= 10^9',
      timeLimitMs: 1000,
      memoryLimitMb: 256,
      proposedDifficulty: 1000,
      intendedAlgorithm: 'Check all pairs (i, j) with nested loops',
      expectedTimeComplexity: 'O(n^2)',
      expectedSpaceComplexity: 'O(n)',
      programmingLanguage: 'cpp',
      referenceSolution: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n;
    long long k;
    cin >> n >> k;
    vector<long long> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    for (int i = 0; i < n; i++) {
        for (int j = i + 1; j < n; j++) {
            if (a[i] + a[j] == k) {
                cout << "YES\\n";
                return 0;
            }
        }
    }
    cout << "NO\\n";
    return 0;
}`,
      editorial:
        'We can use two nested loops to check every pair (i, j) with i < j and see if their sum equals K.',
      testGenerationInfo:
        '10 random tests with N <= 5000 and uniformly random integers.',
      problemFamily: 'two_sum_existence',
      maxN: 200000,
      testCasesCount: 1,
      maxElementValue: 1000000000,
      minElementValue: -1000000000,
      samples: [
        {
          id: 'sample-1',
          input: '4 9\n2 7 11 15',
          expectedOutput: 'YES',
          explanation: '2 + 7 = 9.',
        },
        {
          id: 'sample-2',
          input: '3 10\n1 2 3',
          expectedOutput: 'NO',
          explanation: 'No two elements sum to 10.',
        },
      ],
    },
  },
  {
    id: 'demo-corrected-array-sum',
    badge: 'Demo 3 • Revised 64-bit Sum',
    shortDescription:
      'Clean statement, 64-bit long long accumulator, verified samples, O(n) complexity, and strong test plan.',
    problem: {
      title: 'Subarray Resource Sum (Revised)',
      statement:
        'You are given an array A of N integers representing resource allocations. Compute and print the total sum of all elements in the array. Note that the answer may exceed the 32-bit signed integer range.',
      inputFormat:
        'The first line contains a single integer N (1 <= N <= 10^5).\nThe second line contains N space-separated integers A_1, A_2, ..., A_N (1 <= A_i <= 10^9).',
      outputFormat: 'Print a single 64-bit integer — the sum of all elements of the array.',
      constraints: '1 <= N <= 10^5\n1 <= A_i <= 10^9',
      timeLimitMs: 1000,
      memoryLimitMb: 256,
      proposedDifficulty: 800,
      intendedAlgorithm: 'Single-pass 64-bit accumulation',
      expectedTimeComplexity: 'O(n)',
      expectedSpaceComplexity: 'O(1)',
      programmingLanguage: 'cpp',
      referenceSolution: `#include <iostream>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    long long sum = 0;
    for (int i = 0; i < n; i++) {
        long long x;
        cin >> x;
        sum += x;
    }
    cout << sum << "\\n";
    return 0;
}`,
      editorial:
        'Iterate over all N elements and accumulate them into a 64-bit signed integer (`long long`). Since N <= 10^5 and A_i <= 10^9, the maximum sum is 10^14, which fits comfortably in a 64-bit signed integer (up to ~9.22 * 10^18) but overflows 32-bit integers. Time complexity is O(N) and auxiliary space is O(1).',
      testGenerationInfo:
        'Includes: N=1 minimal case, N=10^5 with all A_i = 10^9 (max 64-bit sum 10^14), all A_i = 1, alternating extremes, and random large tests.',
      problemFamily: 'array_sum',
      maxN: 100000,
      testCasesCount: 1,
      maxElementValue: 1000000000,
      minElementValue: 1,
      samples: [
        {
          id: 'sample-1',
          input: '4\n10 20 30 40',
          expectedOutput: '100',
          explanation: '10 + 20 + 30 + 40 = 100.',
        },
        {
          id: 'sample-2',
          input: '3\n1000000000 1000000000 1000000000',
          expectedOutput: '3000000000',
          explanation: 'Sum of three 10^9 values is 3 * 10^9, requiring 64-bit integer output.',
        },
      ],
    },
  },
];
