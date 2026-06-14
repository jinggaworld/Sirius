#!/bin/bash
set -e

echo ""
echo "=== Sirius Test Suite ==="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "1. Unit Tests"
echo "------------"
if pnpm vitest run tests/unit/ --reporter=verbose; then
  echo -e "${GREEN}✅ Unit tests passed${NC}"
else
  echo -e "${RED}❌ Unit tests failed${NC}"
  exit 1
fi
echo ""

echo "2. Integration Tests"
echo "-------------------"
echo -e "${YELLOW}⚠️  Requires Ollama running with qwen2.5:3b${NC}"
if [ -n "$OLLAMA_HOST" ]; then
  if pnpm vitest run tests/integration/ --reporter=verbose; then
    echo -e "${GREEN}✅ Integration tests passed${NC}"
  else
    echo -e "${RED}❌ Integration tests failed${NC}"
    exit 1
  fi
else
  echo -e "${YELLOW}⏭️  Skipped (OLLAMA_HOST not set)${NC}"
fi
echo ""

echo "3. TypeScript Compilation"
echo "------------------------"
if npx tsc --noEmit; then
  echo -e "${GREEN}✅ TypeScript compilation passed${NC}"
else
  echo -e "${RED}❌ TypeScript compilation failed${NC}"
  exit 1
fi
echo ""

echo "4. Lint"
echo "-------"
if pnpm lint; then
  echo -e "${GREEN}✅ Lint passed${NC}"
else
  echo -e "${RED}❌ Lint warnings found${NC}"
fi
echo ""

echo "5. Production Build"
echo "------------------"
if pnpm build; then
  echo -e "${GREEN}✅ Build passed${NC}"
else
  echo -e "${RED}❌ Build failed${NC}"
  exit 1
fi
echo ""

echo -e "${GREEN}✅✅✅ All tests passed!${NC}"
echo ""
