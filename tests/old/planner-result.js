throw 'RESULT: '+(__out.err?'ERROR '+__out.err:Object.keys(__out).map(function(k){return k+' '+__out[k].length}).join(', ')+(/Ann/.test(__out.home)&&__out.read.length>50000?', ok':', INCOMPLETE'))
