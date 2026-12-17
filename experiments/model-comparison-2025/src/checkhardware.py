import torch
import os
import platform
import psutil
import transformers
import sklearn
import pandas as pd
import prettytable

def report_hardware_and_versions():
    # System info
    print(f"Python version      : {platform.python_version()}")
    print(f"Platform            : {platform.platform()}")
    print(f"CPU cores           : {os.cpu_count()}")
    vm = psutil.virtual_memory()
    print(f"Total system RAM    : {vm.total / (1024**3):.2f} GB\n")

    # CUDA / GPU
    cuda_available = torch.cuda.is_available()
    print(f"CUDA available      : {cuda_available}")
    if cuda_available:
        gpu_count = torch.cuda.device_count()
        print(f"Number of GPUs      : {gpu_count}")
        for i in range(gpu_count):
            prop = torch.cuda.get_device_properties(i)
            print(f"  GPU {i}: {prop.name}")
            print(f"    Total memory    : {prop.total_memory / (1024**3):.2f} GB")
    else:
        print("No CUDA-capable device detected.\n")

    # Library versions
    print("\nLibrary versions:")
    print(f"  PyTorch            : {torch.__version__}")
    print(f"  Transformers       : {transformers.__version__}")
    print(f"  scikit-learn       : {sklearn.__version__}")
    print(f"  pandas             : {pd.__version__}")
    print(f"  PrettyTable        : {prettytable.__version__}")

if __name__ == "__main__":
    report_hardware_and_versions()
