import { z } from 'zod';

export const languages = { cpp: 'C++', python: 'Python', java: 'Java', javascript: 'JavaScript' };
export type Language = keyof typeof languages;
export type Case = { input: string; expected: string };
export const maxCases = 5;
export const requestSchema = z.object({
  language: z.enum(['cpp','python','java','javascript']),
  source: z.string().max(50000).refine(s => s.trim().length > 0),
  input: z.string().max(50000),
  expected: z.string().max(50000),
  mode: z.enum(['run','submit']),
}).strict().refine(r => r.mode !== 'submit' || r.expected.trim().length > 0);
export const resultSchema = z.object({
  verdict: z.enum(['Finished','Accepted','Wrong Answer','Runtime Error','Compilation Error','Time Limit Exceeded','Memory Limit Exceeded','Output Limit Exceeded']),
  output: z.string(), diagnostic: z.string(),
  seconds: z.number().nonnegative().nullable(), memoryKB: z.number().nonnegative().nullable()
});
export type Result = z.infer<typeof resultSchema>;
export const starter: Record<Language,string> = {
  python: `# Read n, then add the next n integers.
import sys

values = list(map(int, sys.stdin.read().split()))
n = values[0]
print(sum(values[1:n + 1]))
`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long sum = 0, x;
    for (int i = 0; i < n; ++i) {
        cin >> x;
        sum += x;
    }
    cout << sum << '\\n';
}
`,
  java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt();
        long sum = 0;
        for (int i = 0; i < n; ++i) {
            sum += in.nextLong();
        }
        System.out.println(sum);
    }
}
`,
  javascript: `const fs = require('node:fs');
const data = fs.readFileSync(0, 'utf8').trim().split(/\\s+/);
const n = Number(data[0]);
let sum = 0n;
for (let i = 1; i <= n; i++) {
    sum += BigInt(data[i]);
}
console.log(sum.toString());
`
};
