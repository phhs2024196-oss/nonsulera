import re, sympy as sp
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor
T = standard_transformations + (implicit_multiplication_application, convert_xor)

def brace(s, i):
    # s[i]=='{' → return (content, end index after '}')
    d = 0
    for j in range(i, len(s)):
        if s[j] == '{': d += 1
        elif s[j] == '}':
            d -= 1
            if d == 0: return s[i+1:j], j+1
    raise ValueError("brace")

def arg(s, i):
    while i < len(s) and s[i] == ' ': i += 1
    if s[i] == '{': return brace(s, i)
    return s[i], i+1

def tex(s):
    s = s.strip().strip('$').strip()
    s = s.replace('\\dfrac', '\\frac').replace('\\tfrac', '\\frac').replace('\\left', '').replace('\\right', '')
    s = s.replace('\\cdot', '*').replace('\\times', '*').replace('\\,', '').replace('\\ ', '').replace('\\!', '')
    s = s.replace('\\pi', ' pi ').replace('\\ln', ' log ').replace('\\infty', 'oo')
    out = ''; i = 0
    while i < len(s):
        if s.startswith('\\frac', i):
            a, i = arg(s, i+5); b, i = arg(s, i); out += f'(({tex(a)})/({tex(b)}))'
        elif s.startswith('\\sqrt', i):
            i += 5; n = None
            if i < len(s) and s[i] == '[':
                j = s.index(']', i); n = s[i+1:j]; i = j+1
            a, i = arg(s, i); out += f'(({tex(a)})**(1/({n})))' if n else f'sqrt({tex(a)})'
        elif s[i] == '^':
            a, i = arg(s, i+1); out += f'**({tex(a)})'
        elif s[i] == '{': a, i = brace(s, i); out += f'({tex(a)})'
        elif s[i] == '\\': raise ValueError('cmd ' + s[i:i+8])
        else: out += s[i]; i += 1
    return out

def value(ans):
    a = str(ans).strip()
    if re.fullmatch(r'-?\d{1,3}(,\d{3})+', a): a = a.replace(',', '')
    if re.search(r'[;=]|,(?!\d{3})|[가-힣]', a): return None
    try:
        expr = tex(a) if '\\' in a or '{' in a else a
        expr = re.sub(r'\bexp\b', 'exp', expr)
        e = parse_expr(expr, transformations=T, local_dict={'e': sp.E, 'E': sp.E, 'pi': sp.pi, 'ln': sp.log})
        if e.free_symbols: return None
        v = complex(sp.N(e, 30))
        if abs(v.imag) > 1e-12: return None
        return float(v.real), sp.sstr(e), sp.latex(e)
    except Exception:
        return None

if __name__ == '__main__':
    for t in ['4','\\dfrac{2}{\\pi}','5*sqrt(3)/4','2250\\pi','3(1-\\ln3)','\\dfrac98','\\left(\\dfrac{5\\pi}{6}+1\\right)^2-1','-\\dfrac{16\\sqrt3}{73}','12\\sqrt{3}-18','\\dfrac23(14\\sqrt2-13)','exp(3*pi/2)/(exp(2*pi)-1)','log((1+E)/2)/2','(1, 2)','1,012','e^{2}-1','\\sqrt[3]{2}']:
        print(t, '→', value(t))
