# VeriBoost : Fast SMT-Based Fault Tolerance Verification forWide Area Networks
by [Ning Kang](https://xjtu-netverify.github.io/people/nkang/), [Peng Zhang](https://xjtu-netverify.github.io/people/pzhang/), [Hao Li](https://haolis.com/), [Jianyuan Zhang](https://xjtu-netverify.github.io/people/jyzhang/)

![Java](https://img.shields.io/badge/Java-8-007396?logo=java&logoColor=white) ![Tests](https://img.shields.io/badge/tests-passing-brightgreen?logo=java) ![Paper](https://img.shields.io/badge/paper-FM2026-orange) ![License](https://img.shields.io/badge/license-Apache--2.0-green)

This is a prototype implementation of the following [paper](https://xjtu-netverify.github.io/papers/2026-fast-smt-based-fault-tolerance-verification-for-wide-area-networks/):

> Ning Kang, Peng Zhang, Hao Li, and Jianyuan Zhang. "Fast SMT-Based Fault Tolerance Verification for Wide Area Networks", FM 2026

---

## Introduction

*VeriBoost* is a tool designed to accelerate fault-tolerance verification for wide-area networks (WANs). It leverages the topological asymmetry of WANs to reduce the failure-scenario space, thereby improving the scalability of network verification. Specifically, *VeriBoost* reduces the failure-scenario space through two techniques:

* **Pruning** links whose failures are irrelevant to the property.
* **Compressing** links whose failures have an equivalent impact on the property.

We implement the core algorithms of *VeriBoost* as a standalone Maven JAR package, veriboost-core, which allows it to be flexibly integrated into various types of network verifiers, including SMT-based, simulation-based, and graph-based verifiers.

This repository demonstrates how to integrate *VeriBoost* with SMT-based verifier Minesweeper [SIGCOMM'17], to accelerate network verification.

For details about the standalone Maven JAR package, see [veriboost-core](https://github.com/XJTU-NetVerify/veriboost-core) for details.

---

## Setup

### Prerequisites

- **Linux System** (Path format errors will occur in Windows, recommend ubuntu22.04)
- **glibc >= 2.29:** (required by Z3 4.12.2)
- **Maven:** version 3.6.3
- **JAVA:** version 1.8
- **Z3:** version 4.12
- **Git**


### Install veriboost-core

* Download and compile the standalone Maven JAR package of *VeriBoost*.

```bash
git clone https://github.com/XJTU-NetVerify/veriboost-core
cd veriboost-core
sudo mvn clean package
```

* Install the JAR into your local Maven repository:

```bash
sudo mvn install:install-file \
    -Dfile=target/veriboost-core-1.0.jar \
    -DgroupId=org.ants \
    -DartifactId=veriboost-core \
    -Dversion=1.0 \
    -Dpackaging=jar \
    -DgeneratePom=true
```

### Install Z3

Note that all the following steps are performed in the root directory.

```bash
cd veriboost/
```

Minesweeper rely on [Z3](https://github.com/Z3Prover/z3).
To facilitate deployment, we package z3 in our `tools/`.

```bash
sudo sh ./tools/install_z3.sh
```

After running the installation script, the following Z3 files will be installed on your system:

- **Library files**

  - `/usr/lib/libz3.so`
  - `/usr/lib/libz3java.so`
- **Executable files**

  - `/usr/bin/z3`
  - `$HOME/.local/bin/z3`

Then, check the install of z3.

```bash
z3 -version
```

You should see output similar to: *Z3 version 4.12.2 - 64 bit*

<!-- 
**Important Notes:**
- Ensure the Z3 binary file has executable permission. If not, use:

```bash
sudo chmod +x Z3_BIN_PATH
``` -->

### Complie VeriBoost

```bash
sudo mvn clean package
```

---

## Code Modification

We have made the following modifications to the [Minesweeper](https://github.com/batfish/batfish/releases/tag/2021-03-16-minesweeper) source code:

- The prune/ directory contains the code for experimental analysis and statistics.
- Code segments between `VERIBOOST_ADD_BEGIN` and `VERIBOOST_ADD_END` mark our modifications to Minesweeper.

```bash
veriboost/
    |
    |----datasets/
    |----results/   
    |----tools/                                     // Scripts for reproduction  
    |----commands/                                  // Commands run VeriBoost   
    |----minesweeper/
    |       |----src/main/java/org/batfish/minesweeper/
    |               |----smt/
    |               |     |----PropertyChecker.java // Interface between Minesweeper
    |               |     |----Encoder.java         // Interface between Minesweeper   
    |               |----prune/                     // Codes for experimental analysis and statistics
    |----...
```

---

## Datasets

`/dataset` directory contains all experimental datasets used in the paper:

- `bgp/`: 9 synthetic BGP configurations from [NetSMT](https://sngroup.org.cn/work/pdf/NetSMT-INFOCOM24.pdf).
- `ospf/`: 3 synthetic OSPF configurations from [Config2spec](https://www.usenix.org/conference/nsdi20/presentation/birkner).

## Reproduction

The experiments are tedious, so we present only the experiments that demonstrate the key conclusions.

### Scalability Evaluation

1. Generate the properties to be verfied (`reaches.txt` will be generated)

```bash
bash tools/run_properties.sh
```

2. Verify the properties (`_results.txt` and `properties_summary.txt` will be generated).

- This file recall the entry point for the VeriBoost main program. For detailed parameter descriptions, see [Runtime Parameters](#runtime-parameters).

```bash
bash tools/run_verification.sh
```

3. Summarize experimental results from (`_results.txt` and `properties_summary.txt`) files. (`/all_summary.csv` will be generated for Minesweeper and VeriBoost).

```bash
bash tools/run_batch_time.sh
```

### Correctness Evalustion

The following command compares properties (based on `properties_summary.txt`) for Minesweeper and VeriBoost. It generates two log files in the `result/correctness/` directory:

- `batch_summary.log`: Summary log with overall comparison results
- `batch_comparison.log`: Detailed log with individual comparison details

```bash
bash tools/compare_all_folder.sh
```

## Development

This section is intended for developers. For simply running *VeriBoost*, this part can be skipped.

### IDE

We use *vscode* for both development and debugging.

### Runtime Parameters

The following command serves as the main entry point for *VeriBoost* property verification:

```bash
java -jar allinone/target/allinone-bundle-0.36.0.jar -cmdfile commands/benchmark/benchmark-arnes
```

We explain the parameters for `benchmark-properties` as the following.

```bash
**init-snapshot** <parameters>
- `path`: Path to the initial network configuration
- `name`: Log identifier for the current run

Example: `init-snapshot dataset/bgp/colt colt-veriboost`

**get smt-benchmark-properties** <parameters>
- `benchmark`: Whether to record Z3 solving statistics (true/false)
- `topologyPath`: Path to topology file within `./dataset` directory
- `prune`: Whether to enable VeriBoost (true/false)
# Other parameters are unused and are for debugging purposes only. 

Example: `get smt-benchmark-properties benchmark=true, networkType=0, topologyPath="wan/default/cogentco_lon", guided=true, prune=true`
```

Run VeriBoost with interactive mode.

```bash
java -jar allinone/target/allinone-bundle-0.36.0.jar -runmode interactive -loglevel info -batfishmode workservice -coordinatorargs "-templatedirs questions"
```

## Developer

- Ning Kang (kangning2018@foxmail.com)
- Peng Zhang (p-zhang@xjtu.edu.cn)
- Jianyuan Zhang

## License

VeriBoost is released under [license](LICENSE).
