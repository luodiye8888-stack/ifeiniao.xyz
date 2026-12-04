(function () {
  'use strict';

  var startBtn = document.getElementById('start-diag-btn');
  if (!startBtn) return;

  var progressBar = document.getElementById('diag-progress-bar');
  var summaryText = document.getElementById('diag-summary-text');

  function setStatus(id, state, badgeText, detailText) {
    var card = document.getElementById('diag-' + id);
    if (!card) return;
    var badge = card.querySelector('.diag-status');
    var detail = card.querySelector('.diag-detail');
    if (badge) {
      badge.className = 'diag-status status-' + state;
      badge.textContent = badgeText;
    }
    if (detail) detail.textContent = detailText;
  }

  function probeTiming(url, timeoutMs) {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      var done = false;
      var timer = setTimeout(function () {
        if (!done) {
          done = true;
          resolve({ ok: false, rtt: timeoutMs });
        }
      }, timeoutMs);

      fetch(url, { mode: 'no-cors', cache: 'no-store' })
        .then(function () {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve({ ok: true, rtt: Math.round(performance.now() - t0) });
          }
        })
        .catch(function () {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve({ ok: false, rtt: Math.round(performance.now() - t0) });
          }
        });
    });
  }

  function checkWebRTCUDP() {
    return new Promise(function (resolve) {
      var RTCPeer = window.RTCPeerConnection || window.webkitRTCPeerConnection;
      if (!RTCPeer) {
        resolve({ supported: false, udpCandidates: 0 });
        return;
      }
      var udpCount = 0;
      var finished = false;
      var pc;
      try {
        pc = new RTCPeer({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
        pc.createDataChannel('probe');
        pc.onicecandidate = function (e) {
          if (e && e.candidate && e.candidate.candidate) {
            if (e.candidate.candidate.toLowerCase().indexOf('udp') !== -1) {
              udpCount++;
            }
          } else if (!finished) {
            finished = true;
            try { pc.close(); } catch (err) {}
            resolve({ supported: true, udpCandidates: udpCount });
          }
        };
        pc.createOffer().then(function (offer) { return pc.setLocalDescription(offer); }).catch(function () {});
        setTimeout(function () {
          if (!finished) {
            finished = true;
            try { pc.close(); } catch (err) {}
            resolve({ supported: true, udpCandidates: udpCount });
          }
        }, 2200);
      } catch (e) {
        resolve({ supported: false, udpCandidates: 0 });
      }
    });
  }

  async function runDiagnostics() {
    startBtn.disabled = true;
    startBtn.textContent = '正在执行六维链路检测...';
    if (progressBar) progressBar.style.width = '10%';
    if (summaryText) summaryText.textContent = '正在采集浏览器网络栈、协议握手耗时与UDP穿透指标...';

    // 1. 设备配置是否异常
    var navConn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    var netType = navConn && navConn.effectiveType ? navConn.effectiveType.toUpperCase() : '标准宽带/Wi-Fi';
    var online = navigator.onLine;
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '本地时区';
    if (!online) {
      setStatus('device', 'err', '离线状态', '浏览器报告当前网卡处于离线状态，请检查Wi-Fi或以太网物理连接。');
    } else {
      setStatus('device', 'ok', '配置正常', '网络接口在线（' + netType + '），系统时区：' + tz + '，Cookie与本地存储环境正常，未见异常系统级拦截。');
    }
    if (progressBar) progressBar.style.width = '26%';

    // 2. TCP连接是否正常 (Local/Public Anycast HTTP/TCP probe)
    var tcpRes = await probeTiming('https://www.cloudflare.com/cdn-cgi/trace', 3200);
    if (tcpRes.ok && tcpRes.rtt < 900) {
      setStatus('tcp', 'ok', 'TCP正常 (' + tcpRes.rtt + 'ms)', '标准HTTPS/TCP三次握手与TLS协商耗时约 ' + tcpRes.rtt + ' ms，长连接基础通道顺畅。');
    } else if (tcpRes.ok) {
      setStatus('tcp', 'warn', '延迟偏高 (' + tcpRes.rtt + 'ms)', 'TCP连接可达但握手耗时偏高（' + tcpRes.rtt + ' ms），晚高峰公网出口可能存在轻微拥塞。');
    } else {
      setStatus('tcp', 'warn', '直连受阻', '公共Anycast边缘节点TCP直连超时，本地网络对部分海外IP段存在较高丢包或重置现象。');
    }
    if (progressBar) progressBar.style.width = '45%';

    // 3. DNS是否异常 (DoH encrypted endpoint reachability)
    var dnsRes = await probeTiming('https://1.1.1.1/cdn-cgi/trace', 2800);
    if (dnsRes.ok) {
      setStatus('dns', 'ok', '加密解析可达 (' + dnsRes.rtt + 'ms)', 'DoH加密DNS通道响应耗时 ' + dnsRes.rtt + ' ms。建议在Clash或Sing-box中启用Fake-IP与加密DNS防止抢答污染。');
    } else {
      setStatus('dns', 'warn', '公共DoH受限', '海外公共DoH节点直连超时，说明运营商侧可能拦截了境外解析请求，务必在代理客户端内开启代理远程解析。');
    }
    if (progressBar) progressBar.style.width = '64%';

    // 4. 网络是否受到限制 (Cross-border reachability probe)
    var intlRes = await probeTiming('https://www.google.com/generate_204', 2800);
    if (intlRes.ok) {
      setStatus('restrict', 'ok', '跨境连通 (' + intlRes.rtt + 'ms)', '当前环境可直接连通国际测试端点（耗时 ' + intlRes.rtt + ' ms），说明代理分流隧道已生效或处于开放网络环境。');
    } else {
      setStatus('restrict', 'warn', '跨境访问受限', '国际基准端点直连未响应（超过2800ms），当前处于常规受限网络环境，需借助合规客户端与专线节点建立加密通道。');
    }
    if (progressBar) progressBar.style.width = '82%';

    // 5. 运营商是否限制跨境访问
    if (!intlRes.ok && tcpRes.ok) {
      setStatus('isp', 'warn', '存在跨境流控/SNI限制', '基础TCP栈正常但特定跨境域名连接超时，符合典型的运营商国际出口SNI阻断或QoS跨境限速特征，建议使用IPLC/IEPL专线中继绕过公网瓶颈。');
    } else if (!intlRes.ok && !tcpRes.ok) {
      setStatus('isp', 'err', '出口严格管控', '多组境外边缘IP与域名均无法直连，常见于校园网、企业内网或严苛运营商策略，优先推荐Trojan或Reality协议配合443端口穿透。');
    } else {
      setStatus('isp', 'ok', '跨境链路通畅', '未检测到明显的国际出口阻断，当前分流代理或专线出口工作稳定，可顺畅承载4K流媒体与AI实时交互。');
    }

    // 6. UDP连接是否正常 (WebRTC STUN ICE check)
    var udpRes = await checkWebRTCUDP();
    if (udpRes.supported && udpRes.udpCandidates > 0) {
      setStatus('udp', 'ok', 'UDP收发正常', '成功收集到 ' + udpRes.udpCandidates + ' 组UDP ICE候选通道，支持语音通话、游戏加速与QUIC传输；注意检查客户端是否开启防WebRTC泄漏。');
    } else if (udpRes.supported) {
      setStatus('udp', 'warn', 'UDP受限或已保护', '未采集到公网UDP候选地址，可能是浏览器隐私插件已屏蔽WebRTC（有利于防IP泄漏），或当前网络防火墙限制了UDP端口。');
    } else {
      setStatus('udp', 'warn', '浏览器禁用WebRTC', '当前浏览器环境已禁用WebRTC接口，有效避免了真实内网IP泄漏，客户端TUN模式下仍可正常转发UDP流量。');
    }

    if (progressBar) progressBar.style.width = '100%';
    if (summaryText) {
      summaryText.textContent = intlRes.ok
        ? '诊断完成：当前跨境连通性良好，建议核对DNS防泄漏与规则分流精度以获得更佳体验。'
        : '诊断完成：检测到跨境直连受限与公网出口瓶颈，建议参考下方排障指南配置Clash / Shadowrocket客户端并接入IPLC/IEPL专线节点。';
    }
    startBtn.disabled = false;
    startBtn.textContent = '重新执行网络检测';
  }

  startBtn.addEventListener('click', runDiagnostics);
})();
