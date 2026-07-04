# OpenAI SDK Python Project

A Python project for building and deploying AI agents using the OpenAI Agents SDK.

## Prerequisites

- Python 3.11+ (currently using Python 3.14)
- macOS, Linux, or Windows with a terminal/shell
- OpenAI API key (get one at [platform.openai.com](https://platform.openai.com))

## Project Setup

### 1. Create and Activate Virtual Environment

The project includes a pre-configured virtual environment at `venv/`. To activate it:

```bash
source venv/bin/activate
```

On Windows, use:
```bash
venv\Scripts\activate
```

### 2. Verify Installation

Check that all required packages are installed:

```bash
pip list | grep -E "openai-agents|python-dotenv|ipykernel"
```

Expected output:
```
ipykernel             7.3.0
openai-agents         0.17.7
python-dotenv         1.2.2
```

### 3. Configure API Key

Edit `.env` and add your OpenAI API key:

```env
OPENAI_API_KEY=your-actual-openai-api-key-here
```

The project automatically loads this via `python-dotenv`.

## Development

### Running Notebooks

VS Code/Cursor automatically detects the `venv` kernel. When you open a `.ipynb` notebook:

1. Click the kernel selector (top-right of notebook)
2. Select **"Python (venv)"**
3. Run cells normally

### Running Python Scripts

Activate the venv and run scripts directly:

```bash
source venv/bin/activate
python your_script.py
```

Or use the venv interpreter directly without activation:

```bash
./venv/bin/python your_script.py
```

### Installing Additional Packages

With the venv activated:

```bash
pip install package-name
```

Save dependencies for reproducibility:

```bash
pip freeze > requirements.txt
```

## Project Structure

```
week-4/openai-sdk-python/
├── venv/                      # Python virtual environment (auto-discovered by VS Code)
├── .vscode/settings.json      # VS Code configuration (default interpreter)
├── .env                       # Environment variables (API keys, secrets)
├── README.md                  # This file
├── requirements.txt           # Python dependencies (optional, create when needed)
└── notebooks/                 # Jupyter notebooks (create as needed)
    └── example.ipynb
```

## Building & Running

### For Notebooks

1. Create or open a `.ipynb` file in the `notebooks/` directory
2. Select the **"Python (venv)"** kernel
3. Write and execute cells
4. Save the notebook

### For Scripts

1. Create a `.py` file (e.g., `main.py`, `agent.py`)
2. Activate venv: `source venv/bin/activate`
3. Run: `python your_file.py`

### Example: Simple Agent

Create `example.py`:

```python
import os
from dotenv import load_dotenv
from openai import OpenAI

# Load environment variables from .env
load_dotenv()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

# Your agent code here
```

Run it:

```bash
source venv/bin/activate
python example.py
```

## Deployment

### Option 1: Containerized Deployment (Docker)

Create a `Dockerfile`:

```dockerfile
FROM python:3.14-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["python", "main.py"]
```

Build and run:

```bash
docker build -t openai-agent .
docker run -e OPENAI_API_KEY=$OPENAI_API_KEY openai-agent
```

### Option 2: Cloud Deployment (AWS Lambda / Google Cloud Functions)

1. Create a minimal `requirements.txt`:
   ```bash
   source venv/bin/activate
   pip freeze > requirements.txt
   ```

2. Package your code:
   ```bash
   zip -r function.zip . -x "venv/*" ".vscode/*" "*.pyc"
   ```

3. Upload to your cloud provider and set environment variables for `OPENAI_API_KEY`

### Option 3: Direct Server Deployment

1. Clone the repository on your server
2. Run setup:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```
3. Set environment variables:
   ```bash
   export OPENAI_API_KEY="your-key-here"
   ```
4. Run your application:
   ```bash
   python main.py
   ```

## Troubleshooting

### Python not found
Ensure `venv` is activated: `source venv/bin/activate`

### Import errors
Reinstall packages: `pip install openai-agents python-dotenv ipykernel`

### API key errors
Check `.env` exists and contains your valid OpenAI API key

### Notebook kernel not found
Reinstall the kernel:
```bash
source venv/bin/activate
python -m ipykernel install --user --name=venv --display-name="Python (venv)"
```

## Resources

- [OpenAI API Documentation](https://platform.openai.com/docs)
- [OpenAI Agents SDK](https://github.com/openai/openai-agents-python)
- [Python venv Guide](https://docs.python.org/3/library/venv.html)
- [Jupyter Notebooks](https://jupyter.org/)

## License

Project structure follows the Claude Code Workshop monorepo guidelines.
