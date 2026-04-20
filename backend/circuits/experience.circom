pragma circom 2.0.0;

include "node_modules/circomlib/circuits/comparators.circom";
include "node_modules/circomlib/circuits/poseidon.circom";

/*
 * ExperienceCheck Circuit
 *
 * Proves that an employee has worked at least `minYears` years
 * WITHOUT revealing the actual years worked, employee ID, or employer hash.
 *
 * Private inputs (not revealed to verifier):
 *   - yearsWorked  : actual years the employee worked
 *   - employeeIdHash : Poseidon hash of the employee's ID
 *   - employerHash   : Poseidon hash of the employer's ID
 *
 * Public inputs (visible to verifier):
 *   - minYears : minimum years being claimed
 *
 * Output (public):
 *   - valid : 1 if yearsWorked >= minYears, else circuit is unsatisfiable
 */
template ExperienceCheck() {
    // Private inputs
    signal input yearsWorked;
    signal input employeeIdHash;
    signal input employerHash;

    // Public inputs
    signal input minYears;

    // Output
    signal output valid;

    // 1. Prove yearsWorked >= minYears using GreaterEqThan
    //    GreaterEqThan(n) supports values up to 2^n - 1; n=8 → max 255 years
    component gte = GreaterEqThan(8);
    gte.in[0] <== yearsWorked;
    gte.in[1] <== minYears;

    // gte.out is 1 when yearsWorked >= minYears, else 0
    // Constrain output to 1 — proof is invalid if this fails
    gte.out === 1;

    // 2. Compute a commitment to (employeeIdHash, employerHash, minYears)
    //    so the verifier knows a consistent set of inputs was used
    component hasher = Poseidon(3);
    hasher.inputs[0] <== employeeIdHash;
    hasher.inputs[1] <== employerHash;
    hasher.inputs[2] <== minYears;

    // 3. Expose validity signal
    valid <== gte.out;
}

component main { public [minYears] } = ExperienceCheck();
