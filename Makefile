.PHONY: help new list

help:
	@echo "Usage:"
	@echo "  make list"
	@echo "  make new TEMPLATE=python TARGET=../my-app"
	@echo "  make new TEMPLATE=node-ts TARGET=../my-web DESCRIPTION='My web app'"
	@echo "Optional: AUTHOR='Your Name', EXTRA_ARGS='--no-git'"

new:
	@test -n "$(TEMPLATE)" || { echo "TEMPLATE is required. Run 'make list' to see available templates."; exit 1; }
	@test -n "$(TARGET)" || { echo "TARGET is required, e.g. make new TEMPLATE=python TARGET=../my-app"; exit 1; }
	./scripts/new-project.sh "$(TEMPLATE)" "$(TARGET)" \
		$(if $(DESCRIPTION),--description "$(DESCRIPTION)") \
		$(if $(AUTHOR),--author "$(AUTHOR)") \
		$(EXTRA_ARGS)

list:
	@./scripts/new-project.sh --list
