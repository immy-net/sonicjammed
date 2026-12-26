"""Remove only the redundant frame delay in the exact Build 14 S1/S2 engines.

Usage: python tools/patch-native-frame-delay.py s1 input.wasm output.wasm
The caller must schedule RetroEngine::Run at 60 Hz. SDL_Delay elsewhere, audio,
gameplay and saves are unchanged. Unknown builds are rejected before writing.
"""
from pathlib import Path
import hashlib
import json
import sys

PROFILES = {
    's1': ('a1ec5152283f45f422cf30583cdb4f4906bd4e413665ff9ee42adf0a779fed95',
           '41bfe2d86195a12ddc3746112ecdfc5f3a2bdbdcdd1e023be11fea307cec54c4', '10ad0f'),
    's2': ('712597e76ab494ce2e372a209f2a76f100a004be84470793b7008186085cac6e',
           'd37ebd02797b89292fde6daec881bb54ccc0df4ef94fe0e0db2ae6b66f9db3c0', '10910f'),
}

def uleb(data, pos):
    value = shift = 0
    while True:
        byte = data[pos]
        pos += 1
        value |= (byte & 127) << shift
        if not byte & 128:
            return value, pos
        shift += 7

def patch(game, data):
    expected, body_hash, instruction = PROFILES[game]
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError('Unrecognised engine: expected the exact Build 14 release WASM')
    pos, imports, body_start = 8, 0, None
    while pos < len(data):
        tag = data[pos]
        size, start = uleb(data, pos + 1)
        end = start + size
        if tag == 2:
            # Both hash-verified builds import functions only.
            imports, _ = uleb(data, start)
        if tag == 10:
            count, cursor = uleb(data, start)
            for index in range(count):
                length, cursor = uleb(data, cursor)
                if index + imports == 647:  # RetroEngine::Run()
                    body_start = cursor
                    if hashlib.sha256(data[cursor:cursor+length]).hexdigest() != body_hash:
                        raise ValueError('Unexpected RetroEngine::Run body')
                cursor += length
        pos = end
    if body_start is None:
        raise ValueError('Missing RetroEngine::Run body')
    offset = body_start + 397
    before, after = bytes.fromhex(instruction), bytes.fromhex('1a0101')
    if data[offset:offset+3] != before:
        raise ValueError('Unexpected frame delay instruction')
    # call SDL_Delay(i32)->void becomes drop; nop; nop. Section/body sizes and
    # stack effects stay identical; the normal JS scheduler provides the wait.
    result = data[:offset] + after + data[offset+3:]
    return result, {'function': 'RetroEngine::Run()', 'functionIndex': 647,
        'bodyOffset': 397, 'fileOffset': offset, 'before': before.hex(),
        'after': after.hex(), 'inputSha256': expected,
        'outputSha256': hashlib.sha256(result).hexdigest()}

if __name__ == '__main__':
    game, source, target = sys.argv[1:]
    result, audit = patch(game, Path(source).read_bytes())
    Path(target).write_bytes(result)
    print(json.dumps(audit, indent=2))
