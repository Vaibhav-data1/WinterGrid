# Match the Lambda Python 3.12 Linux x86_64 target even on other build hosts.
build-ApiFunction:
	python3 -m pip install --require-hashes --only-binary=:all: --platform manylinux2014_x86_64 --implementation cp --python-version 3.12 --abi cp312 --no-compile -r requirements.txt --target "$(ARTIFACTS_DIR)"
	python3 -c "import shutil; shutil.copytree('wintergrid', r'$(ARTIFACTS_DIR)/wintergrid', dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))"
