export function exportAsCurl(request) {
  const { method, url, headers, body } = request;

  let cmd = `curl -X ${method}`;
  cmd += ` '${url}'`;

  for (const [k, v] of Object.entries(headers || {})) {
    cmd += ` \\\n  -H '${k}: ${v}'`;
  }

  if (body && !["GET", "HEAD"].includes(method)) {
    const escaped = body.replace(/'/g, "'\\''");
    cmd += ` \\\n  -d '${escaped}'`;
  }

  return cmd + "\n";
}

export function exportAsPython(request) {
  const { method, url, headers, body } = request;

  let code = `import requests\n\n`;
  code += `url = '${url}'\n`;

  if (headers && Object.keys(headers).length > 0) {
    code += `headers = ${JSON.stringify(headers, null, 2)}\n`;
  }

  const methodLower = (method || "GET").toLowerCase();
  code += `\nresponse = requests.${methodLower}(url`;
  if (headers && Object.keys(headers).length > 0) code += `, headers=headers`;
  if (body && !["GET", "HEAD"].includes(method)) {
    const escaped = body.replace(/'/g, "\\'");
    code += `, data='${escaped}'`;
  }
  code += `)\n\nprint(response.status_code)\nprint(response.text)\n`;

  return code;
}

export function exportAsNode(request) {
  const { method, url, headers, body } = request;

  let code = `const url = '${url}';\n`;
  code += `const options = {\n  method: '${method}',\n`;

  if (headers && Object.keys(headers).length > 0) {
    code += `  headers: ${JSON.stringify(headers, null, 2).replace(/\n/g, "\n  ")},\n`;
  }

  if (body && !["GET", "HEAD"].includes(method)) {
    code += `  body: ${JSON.stringify(body)},\n`;
  }

  code += `};\n\n`;
  code += `const response = await fetch(url, options);\n`;
  code += `const data = await response.text();\n`;
  code += `console.log(data);\n`;

  return code;
}
